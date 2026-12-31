import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createClothSolver, VerletClothSolver } from '../src/three/cloth';
import { GARMENT_3D_META } from '../src/data/garment3d.generated';
import type { ClothConfig } from '../src/types';

function makeShellGeometry(rings: number, segments: number, closed = true) {
  // 闭口衣片：columns = segments（首尾环绕）；开口衣片：columns = segments + 1（前中留 0.4rad 开口，首尾不相连）
  const columns = closed ? segments : segments + 1;
  const gap = closed ? 0 : 0.2;
  const positions = new Float32Array(rings * columns * 3);
  for (let r = 0; r < rings; r += 1) {
    const y = 1.25 - r * 0.07;
    const radius = 0.15 + r * 0.012;
    for (let s = 0; s < columns; s += 1) {
      const t = closed ? s / segments : s / segments;
      const a = closed ? t * Math.PI * 2 : gap + t * (Math.PI * 2 - 2 * gap);
      const i = (r * columns + s) * 3;
      positions[i] = Math.sin(a) * radius;
      positions[i + 1] = y;
      positions[i + 2] = Math.cos(a) * radius;
    }
  }
  const indices: number[] = [];
  for (let r = 0; r < rings - 1; r += 1) {
    for (let s = 0; s < segments; s += 1) {
      const s2 = closed ? (s + 1) % segments : s + 1;
      const a = r * columns + s;
      const b = r * columns + s2;
      const c = (r + 1) * columns + s;
      const d = (r + 1) * columns + s2;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const cfg: ClothConfig = {
  type: 'verlet-tube',
  rings: 12,
  segments: 8,
  columns: 8,
  closed: true,
  simStartRow: 3,
  gravity: 2.4,
  damping: 0.985,
  stiffness: 0.75,
  iterations: 2,
  windStrength: 0.9,
  shapeMemory: 10,
  maxOffset: 0.12,
  collision: [
    { y: 0.4, rx: 0.2, rz: 0.2 },
    { y: 1.3, rx: 0.2, rz: 0.2 },
  ],
};

describe('3D 布料近似（Verlet + 碰撞）', () => {
  it('工厂返回 Verlet 求解器', () => {
    const geo = makeShellGeometry(cfg.rings, cfg.segments, cfg.closed);
    const solver = createClothSolver(geo, cfg);
    expect(solver).toBeInstanceOf(VerletClothSolver);
    expect(solver.kind).toBe('verlet-tube');
    solver.dispose();
  });

  it('固定行（肩部/胸口）不动，模拟行在风与冲量下产生位移，且位移不超过上限', () => {
    const geo = makeShellGeometry(cfg.rings, cfg.segments, cfg.closed);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rest = Float32Array.from(pos.array as Float32Array);
    const solver = createClothSolver(geo, cfg);
    for (let i = 0; i < 90; i += 1) {
      solver.step(1 / 60, { time: i / 60, wind: [1.8, 0, 0.6], impulse: [0, 0, 0], intensity: 1 });
    }
    let moved = 0;
    let maxDisp = 0;
    for (let r = 0; r < cfg.rings; r += 1) {
      for (let s = 0; s < cfg.segments; s += 1) {
        const idx = (r * cfg.segments + s) * 3;
        const dx = pos.array[idx] - rest[idx];
        const dy = pos.array[idx + 1] - rest[idx + 1];
        const dz = pos.array[idx + 2] - rest[idx + 2];
        const d = Math.hypot(dx, dy, dz);
        maxDisp = Math.max(maxDisp, d);
        if (r < cfg.simStartRow - 1) {
          expect(d).toBeLessThan(1e-6);
        } else if (d > 1e-3) {
          moved += 1;
        }
      }
    }
    expect(moved).toBeGreaterThan(10);
    expect(maxDisp).toBeGreaterThan(0.005);
    expect(maxDisp).toBeLessThanOrEqual(cfg.maxOffset + 1e-4);
    // 下摆（远离固定行）通常比靠近固定行晃得更多
    solver.dispose();
  });

  it('与身体胶囊碰撞：布料被风压向身体时会被推到碰撞半径之外', () => {
    const geo = makeShellGeometry(cfg.rings, cfg.segments, cfg.closed);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const solver = createClothSolver(geo, cfg);
    for (let i = 0; i < 120; i += 1) {
      // 强风把布料往 -Z / 中心压
      solver.step(1 / 60, { time: i / 60, wind: [0, 0, -6], impulse: [0, 0, -6], intensity: 1 });
    }
    for (let r = cfg.simStartRow; r < cfg.rings; r += 1) {
      for (let s = 0; s < cfg.segments; s += 1) {
        const idx = (r * cfg.segments + s) * 3;
        const x = pos.array[idx] as number;
        const z = pos.array[idx + 2] as number;
        // 允许一点约束误差
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(0.19);
      }
    }
    solver.dispose();
  });

  it('椭圆碰撞截面：前后半轴更小时，布料按椭圆边界被推回而不是被推到圆形半径', () => {
    const geo = makeShellGeometry(cfg.rings, cfg.segments, cfg.closed);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rest = Float32Array.from(pos.array as Float32Array);
    const rx = 0.3;
    const rz = 0.07;
    const solver = createClothSolver(geo, {
      ...cfg,
      collision: [
        { y: 0.4, rx, rz },
        { y: 1.3, rx, rz },
      ],
    });
    for (let i = 0; i < 120; i += 1) {
      // 实际强度范围内的风把前片压向身体（受 maxOffset 限制，不会穿到背面）
      solver.step(1 / 60, { time: i / 60, wind: [0, 0, -2.2], impulse: [0, 0, -2.2], intensity: 1 });
    }
    for (let r = cfg.simStartRow; r < cfg.rings; r += 1) {
      for (let s = 0; s < cfg.segments; s += 1) {
        const idx = (r * cfg.segments + s) * 3;
        const x = pos.array[idx] as number;
        const z = pos.array[idx + 2] as number;
        // 椭圆归一化距离应接近或大于 1（允许约束迭代带来的少量误差）
        expect(Math.hypot(x / rx, z / rz)).toBeGreaterThanOrEqual(0.93);
        // 前片（静止时在身体前方）被压向身体后，停在椭圆前边界附近：
        // 不会停在圆形半径 0.2 上（|z| ≤ rz 量级），也不会被压穿到背面
        if (rest[idx + 2] > 0.05) {
          expect(z).toBeGreaterThan(-0.02);
          expect(z).toBeLessThanOrEqual(rest[idx + 2] + 0.01);
        }
      }
    }
    solver.dispose();
  });

  it('reset() 能把布料恢复到静止位置，低性能模式也能正常运行', () => {
    const geo = makeShellGeometry(cfg.rings, cfg.segments, cfg.closed);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rest = Float32Array.from(pos.array as Float32Array);
    const solver = createClothSolver(geo, cfg, true);
    for (let i = 0; i < 20; i += 1) solver.step(1 / 60, { time: i / 60, wind: [2, 0, 1], impulse: [1, 0, 0], intensity: 0.75 });
    solver.reset();
    for (let i = 0; i < rest.length; i += 1) {
      expect(pos.array[i]).toBeCloseTo(rest[i], 6);
    }
    expect(geo.attributes.normal).toBeTruthy();
    solver.dispose();
  });

  it('开口衣片（门襟 / 开衫 / V 领）：首尾两列不相连，开口两缘可各自随风摆动且不会互相拉扯', () => {
    const openCfg: ClothConfig = { ...cfg, columns: 9, closed: false };
    const geo = makeShellGeometry(openCfg.rings, openCfg.segments, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rest = Float32Array.from(pos.array as Float32Array);
    const solver = createClothSolver(geo, openCfg);
    // 沿 X 方向吹风：闭口衣片会被整体拉成椭圆；开口衣片两缘应能独立偏移
    for (let i = 0; i < 90; i += 1) {
      solver.step(1 / 60, { time: i / 60, wind: [2.4, 0, 0], impulse: [0, 0, 0], intensity: 1 });
    }
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 1) expect(Number.isFinite(arr[i])).toBe(true);
    const row = openCfg.rings - 1;
    const leftCol = row * openCfg.columns;
    const rightCol = row * openCfg.columns + openCfg.columns - 1;
    const restGap = Math.hypot(
      rest[leftCol * 3] - rest[rightCol * 3],
      rest[leftCol * 3 + 1] - rest[rightCol * 3 + 1],
      rest[leftCol * 3 + 2] - rest[rightCol * 3 + 2],
    );
    const nowGap = Math.hypot(
      arr[leftCol * 3] - arr[rightCol * 3],
      arr[leftCol * 3 + 1] - arr[rightCol * 3 + 1],
      arr[leftCol * 3 + 2] - arr[rightCol * 3 + 2],
    );
    // 开口两缘没有横向约束相连：间距会随摆动变化（闭口时同一位置是相邻列，距离几乎不变）
    expect(Math.abs(nowGap - restGap)).toBeGreaterThan(0.002);
    expect(nowGap).toBeLessThan(restGap + openCfg.maxOffset * 2 + 0.02);
    solver.dispose();
  });

  it('四件服装的布料配置都能在真实网格规模下稳定运行', () => {
    for (const [id, meta] of Object.entries(GARMENT_3D_META)) {
      const geo = makeShellGeometry(meta.rings, meta.segments, meta.closed);
      const garmentCfg: ClothConfig = {
        ...cfg,
        rings: meta.rings,
        segments: meta.segments,
        columns: meta.columns,
        closed: meta.closed,
        simStartRow: meta.simStartRow,
      };
      const solver = createClothSolver(geo, garmentCfg);
      for (let i = 0; i < 60; i += 1) solver.step(1 / 60, { time: i / 60, wind: [1, 0, 0.5], impulse: [0, 0, 0], intensity: 1 });
      const arr = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < arr.length; i += 1) expect(Number.isFinite(arr[i])).toBe(true);
      expect(id.length).toBeGreaterThan(0);
      solver.dispose();
    }
  });
});
