import * as THREE from 'three';
import type { ClothConfig } from '../types';

/**
 * 3D 布料近似模拟（CPU Verlet 质点弹簧 + 胶囊碰撞近似）。
 *
 * 网格约定：服装 GLB 的第一个几何体是躯干衣片网格，顶点顺序 = row * columns + col，
 * 行从领口/肩部（row 0）到下摆（row rings-1）。columns = closed ? segments : segments + 1：
 * 闭口衣片首尾环绕，前中开口（门襟 / 开衫 / V 领）首尾两列不相连。
 * row >= simStartRow 的部分参与模拟，更上面的行视为固定（缝在肩部 / 胸口，跟着骨骼走）。
 *
 * 可替换接口：ClothSolver 是布料求解器的统一抽象，未来接入 Rapier / Cannon / Ammo /
 * GPU 布料（compute shader / 顶点动画纹理）时，只需实现同一接口并在 createClothSolver 里切换，
 * 场景组件不需要改动。
 */

export interface ClothStepContext {
  /** 秒 */
  time: number;
  /** 世界空间里的风 / 惯性加速度（相对量级） */
  wind: [number, number, number];
  /** 拖拽 / 穿衣动画产生的惯性冲量（由控制器写入，逐帧衰减） */
  impulse: [number, number, number];
  /** 0..1 整体强度（低性能设备可调低） */
  intensity: number;
}

export interface ClothSolver {
  readonly kind: string;
  /** 每帧推进，并把结果写回 geometry.position / normal */
  step(dt: number, ctx: ClothStepContext): void;
  /** 回到静止状态（脱下 / 重新穿上时） */
  reset(): void;
  dispose(): void;
}

export const DEFAULT_CLOTH_CONFIG = {
  gravity: 2.4,
  damping: 0.985,
  stiffness: 0.72,
  iterations: 2,
  windStrength: 0.85,
  shapeMemory: 10,
  maxOffset: 0.16,
  // 模特躯干轮廓 BODY_TORSO（tools/generate-assets.mjs）+ 12mm：比基础内搭（躯干 +6mm）再外扩 6mm，
  // 布料贴体时既不会和皮肤 / 内搭互相穿插，又小于各服装静止半径，静止版型不会被顶开
  collision: [
    { y: 0.5, rx: 0.148, rz: 0.078 },
    { y: 0.72, rx: 0.158, rz: 0.09 },
    { y: 0.8, rx: 0.127, rz: 0.105 },
    { y: 0.87, rx: 0.169, rz: 0.126 },
    { y: 0.94, rx: 0.178, rz: 0.133 },
    { y: 1.0, rx: 0.163, rz: 0.123 },
    { y: 1.06, rx: 0.138, rz: 0.107 },
    { y: 1.13, rx: 0.121, rz: 0.095 },
    { y: 1.21, rx: 0.142, rz: 0.112 },
    { y: 1.29, rx: 0.161, rz: 0.13 },
    { y: 1.34, rx: 0.166, rz: 0.12 },
    { y: 1.4, rx: 0.177, rz: 0.108 },
    { y: 1.445, rx: 0.18, rz: 0.098 },
  ] as { y: number; rx: number; rz: number }[],
} satisfies Omit<ClothConfig, 'type' | 'rings' | 'segments' | 'columns' | 'closed' | 'simStartRow'>;

interface Constraint {
  a: number;
  b: number;
  rest: number;
  /** 0..1 权重（剪切约束更软） */
  k: number;
}

export class VerletClothSolver implements ClothSolver {
  readonly kind = 'verlet-tube';
  private readonly geometry: THREE.BufferGeometry;
  private readonly cfg: ClothConfig;
  private readonly particles: number;
  private readonly columns: number;
  private readonly closed: boolean;
  private readonly simStartRow: number;
  private readonly rest: Float32Array;
  private readonly pos: Float32Array;
  private readonly prev: Float32Array;
  private readonly pinned: Uint8Array;
  private readonly constraints: Constraint[] = [];
  private readonly baseAll: Float32Array;
  private readonly timeScale: number;
  private frame = 0;

  constructor(geometry: THREE.BufferGeometry, cfg: ClothConfig, lowPerf = false) {
    this.geometry = geometry;
    this.cfg = cfg;
    this.closed = cfg.closed;
    this.columns = cfg.columns;
    this.simStartRow = cfg.simStartRow;
    const position = geometry.attributes.position as THREE.BufferAttribute;
    this.baseAll = new Float32Array(position.array as Float32Array);
    // 模拟行从 simStartRow - 1 开始（这一行固定，作为缝线锚点）
    const firstRow = Math.max(0, cfg.simStartRow - 1);
    const rows = cfg.rings - firstRow;
    const cols = this.columns;
    this.particles = rows * cols;
    this.rest = new Float32Array(this.particles * 3);
    this.pos = new Float32Array(this.particles * 3);
    this.prev = new Float32Array(this.particles * 3);
    this.pinned = new Uint8Array(this.particles);
    this.timeScale = lowPerf ? 0.5 : 1;

    for (let r = 0; r < rows; r += 1) {
      const row = firstRow + r;
      for (let s = 0; s < cols; s += 1) {
        const p = r * cols + s;
        const src = (row * cols + s) * 3;
        this.rest[p * 3] = this.baseAll[src];
        this.rest[p * 3 + 1] = this.baseAll[src + 1];
        this.rest[p * 3 + 2] = this.baseAll[src + 2];
        this.pinned[p] = r === 0 ? 1 : 0;
      }
    }
    this.reset();

    // 结构约束（横向 / 纵向） + 剪切 / 弯曲约束（斜向）；开口衣片首尾两列不相连
    for (let r = 0; r < rows; r += 1) {
      for (let s = 0; s < cols; s += 1) {
        const a = r * cols + s;
        const hasRight = this.closed || s < cols - 1;
        const hasLeft = this.closed || s > 0;
        const right = hasRight ? r * cols + ((s + 1) % cols) : -1;
        if (hasRight) this.addConstraint(a, right, 1);
        if (r < rows - 1) {
          const down = (r + 1) * cols + s;
          this.addConstraint(a, down, 1);
          if (hasRight) this.addConstraint(a, (r + 1) * cols + ((s + 1) % cols), 0.45);
          if (hasRight) this.addConstraint(right, down, 0.45);
          if (hasLeft) this.addConstraint(a, (r + 1) * cols + ((s + cols - 1) % cols), 0.2);
        }
      }
    }
  }

  private addConstraint(a: number, b: number, k: number): void {
    const ax = this.rest[a * 3];
    const ay = this.rest[a * 3 + 1];
    const az = this.rest[a * 3 + 2];
    const bx = this.rest[b * 3];
    const by = this.rest[b * 3 + 1];
    const bz = this.rest[b * 3 + 2];
    const rest = Math.hypot(ax - bx, ay - by, az - bz);
    if (rest > 1e-5) this.constraints.push({ a, b, rest, k });
  }

  reset(): void {
    this.pos.set(this.rest);
    this.prev.set(this.rest);
    this.writeBack();
  }

  private collisionRadii(y: number): { rx: number; rz: number } | null {
    const profile = this.cfg.collision;
    if (!profile.length) return null;
    if (y <= profile[0].y) return profile[0];
    if (y >= profile[profile.length - 1].y) return profile[profile.length - 1];
    for (let i = 0; i < profile.length - 1; i += 1) {
      const a = profile[i];
      const b = profile[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
        return { rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t };
      }
    }
    return null;
  }

  step(dtRaw: number, ctx: ClothStepContext): void {
    const dt = Math.min(0.033, Math.max(0.004, dtRaw));
    const cfg = this.cfg;
    const seg = this.columns;
    const rows = this.particles / seg;
    const windScale = ctx.intensity;
    const impulse = ctx.impulse;
    const wind = ctx.wind;
    const dt2 = dt * dt;
    const damping = cfg.damping;
    const shapeMemory = Number.isFinite(cfg.shapeMemory) ? cfg.shapeMemory : 0;

    // 1. Verlet 积分
    for (let r = 1; r < rows; r += 1) {
      // 越靠近下摆，布料越轻、越容易被风与惯性带动
      const depth = r / Math.max(1, rows - 1);
      const weight = 0.25 + 0.75 * depth;
      for (let s = 0; s < seg; s += 1) {
        const p = r * seg + s;
        const i = p * 3;
        const px = this.pos[i];
        const py = this.pos[i + 1];
        const pz = this.pos[i + 2];
        const vx = (px - this.prev[i]) * damping;
        const vy = (py - this.prev[i + 1]) * damping;
        const vz = (pz - this.prev[i + 2]) * damping;
        this.prev[i] = px;
        this.prev[i + 1] = py;
        this.prev[i + 2] = pz;
        const flutter = Math.sin(ctx.time * 2.3 + s * 0.7 + r * 0.9) * 0.5 + 0.5;
        // 形状记忆：把质点拉回静止版型，让衣摆保持剪裁轮廓，只在风/惯性下柔和摆动
        const rx = this.rest[i] - px;
        const ry = this.rest[i + 1] - py;
        const rz = this.rest[i + 2] - pz;
        const ax =
          (wind[0] * (0.45 + 0.55 * flutter) + impulse[0]) * cfg.windStrength * weight * windScale +
          rx * shapeMemory;
        // 纵向（沿衣长方向）用更强的形状记忆：梭织/针织衣片不会像橡皮筋那样被重力拉长，
        // 否则模拟首行与固定行之间会被拉出一条缝，露出内搭；横向仍保持柔和摆动
        const ay = (-cfg.gravity + wind[1] * flutter + impulse[1]) * weight * windScale + ry * shapeMemory * 8;
        const az =
          (wind[2] * (0.45 + 0.55 * flutter) + impulse[2]) * cfg.windStrength * weight * windScale +
          rz * shapeMemory;
        this.pos[i] = px + vx + ax * dt2;
        this.pos[i + 1] = py + vy + ay * dt2;
        this.pos[i + 2] = pz + vz + az * dt2;
      }
    }

    // 2. 约束迭代（距离约束 + 最大位移限制 + 身体胶囊碰撞）
    const iterations = this.cfg.iterations;
    for (let iter = 0; iter < iterations; iter += 1) {
      for (const c of this.constraints) {
        const pa = c.a * 3;
        const pb = c.b * 3;
        const ax = this.pos[pa];
        const ay = this.pos[pa + 1];
        const az = this.pos[pa + 2];
        const bx = this.pos[pb];
        const by = this.pos[pb + 1];
        const bz = this.pos[pb + 2];
        let dx = bx - ax;
        let dy = by - ay;
        let dz = bz - az;
        const len = Math.hypot(dx, dy, dz) || 1e-6;
        const diff = ((len - c.rest) / len) * c.k * cfg.stiffness;
        dx *= diff;
        dy *= diff;
        dz *= diff;
        const pinA = this.pinned[c.a];
        const pinB = this.pinned[c.b];
        if (pinA && pinB) continue;
        if (pinA) {
          this.pos[pb] -= dx;
          this.pos[pb + 1] -= dy;
          this.pos[pb + 2] -= dz;
        } else if (pinB) {
          this.pos[pa] += dx;
          this.pos[pa + 1] += dy;
          this.pos[pa + 2] += dz;
        } else {
          this.pos[pa] += dx * 0.5;
          this.pos[pa + 1] += dy * 0.5;
          this.pos[pa + 2] += dz * 0.5;
          this.pos[pb] -= dx * 0.5;
          this.pos[pb + 1] -= dy * 0.5;
          this.pos[pb + 2] -= dz * 0.5;
        }
      }
    }

    // 3. 位移上限 + 与身体胶囊（沿 Y 轴的椭圆近似）的碰撞
    const maxOffset = cfg.maxOffset;
    const maxOffset2 = maxOffset * maxOffset;
    for (let r = 1; r < rows; r += 1) {
      for (let s = 0; s < seg; s += 1) {
        const p = r * seg + s;
        const i = p * 3;
        let dx = this.pos[i] - this.rest[i];
        let dy = this.pos[i + 1] - this.rest[i + 1];
        let dz = this.pos[i + 2] - this.rest[i + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > maxOffset2) {
          const k = maxOffset / Math.sqrt(d2);
          dx *= k;
          dy *= k;
          dz *= k;
          this.pos[i] = this.rest[i] + dx;
          this.pos[i + 1] = this.rest[i + 1] + dy;
          this.pos[i + 2] = this.rest[i + 2] + dz;
        }
        const x = this.pos[i];
        const y = this.pos[i + 1];
        const z = this.pos[i + 2];
        const radii = this.collisionRadii(y);
        if (radii && radii.rx > 0 && radii.rz > 0) {
          // 椭圆截面（左右 rx / 前后 rz）：把陷进身体椭圆的质点沿缩放后的径向推回椭圆边界
          const ex = x / radii.rx;
          const ez = z / radii.rz;
          const e = Math.hypot(ex, ez);
          if (e < 1) {
            if (e < 1e-4) {
              this.pos[i + 2] = z + radii.rz;
            } else {
              const push = 1 / e;
              this.pos[i] = x * push;
              this.pos[i + 2] = z * push;
            }
          }
        }
      }
    }

    // 4. 写回几何体（每两帧一次也能保持流畅；低性能设备可降频）
    this.frame += 1;
    if (this.timeScale >= 1 || this.frame % 2 === 0) this.writeBack();
  }

  private writeBack(): void {
    const position = this.geometry.attributes.position as THREE.BufferAttribute;
    const array = position.array as Float32Array;
    const firstRow = Math.max(0, this.simStartRow - 1);
    const seg = this.columns;
    const rows = this.particles / seg;
    for (let r = 0; r < rows; r += 1) {
      const row = firstRow + r;
      for (let s = 0; s < seg; s += 1) {
        const p = (r * seg + s) * 3;
        const dst = (row * seg + s) * 3;
        array[dst] = this.pos[p];
        array[dst + 1] = this.pos[p + 1];
        array[dst + 2] = this.pos[p + 2];
      }
    }
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    // 扩大包围球，保证射线拾取与视锥裁剪仍然正确
    if (this.geometry.boundingSphere) {
      this.geometry.boundingSphere.radius += 0.02;
    }
  }

  dispose(): void {
    // 几何体由 GarmentInstance 统一释放
  }
}

/**
 * 布料求解器工厂。未来接入真实物理引擎时在这里替换实现：
 *   - Rapier / Cannon / Ammo：创建布料刚体/关节，把网格顶点同步回 geometry；
 *   - GPU：用 compute shader / 顶点动画纹理，接口保持 step(dt, ctx) 不变。
 */
export function createClothSolver(
  geometry: THREE.BufferGeometry,
  cfg: ClothConfig,
  lowPerf = false,
): ClothSolver {
  return new VerletClothSolver(geometry, cfg, lowPerf);
}
