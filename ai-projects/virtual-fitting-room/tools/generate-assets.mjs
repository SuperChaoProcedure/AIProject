/**
 * 程序化生成 3D 虚拟试衣间资产（GLB + 元数据）：
 *   public/assets/models/model-linxi.glb        带 20 根骨骼的 SkinnedMesh 数字模特「林汐」（五官 / 发型 / 基础内搭）
 *   public/assets/garments/{trench,dress,cardigan,shirt}.glb   与模特共用同一套骨骼的 3D 服装（真实衣片结构）
 *   src/data/garment3d.generated.ts            布料模拟所需的网格拓扑元数据
 *
 * 运行：node tools/generate-assets.mjs
 * 说明：所有资产都是真实的 glTF 2.0 二进制文件（含 skin / inverseBindMatrices / JOINTS_0 / WEIGHTS_0），
 *      运行时用 GLTFLoader 加载，不依赖外部下载。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MODEL_OUT = path.join(ROOT, 'public/assets/models/model-linxi.glb');
const GARMENT_DIR = path.join(ROOT, 'public/assets/garments');
const META_OUT = path.join(ROOT, 'src/data/garment3d.generated.ts');

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((b) => {
        this.result = b;
        this.onloadend?.();
        this.onload?.(new Event('load'));
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((b) => {
        this.result = `data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;
        this.onloadend?.();
        this.onload?.(new Event('load'));
      });
    }
  };
}

/* ------------------------------------------------------------------ */
/*  骨骼定义（模特与所有服装共用，名字与顺序必须完全一致）               */
/* ------------------------------------------------------------------ */

const BONE_DEFS = [
  ['Root', null, 0, 0, 0],
  ['Hips', 'Root', 0, 0.96, 0],
  ['Spine', 'Hips', 0, 1.1, 0],
  ['Chest', 'Spine', 0, 1.3, 0],
  ['Neck', 'Chest', 0, 1.48, 0],
  ['Head', 'Neck', 0, 1.58, 0],
  ['LeftShoulder', 'Chest', -0.06, 1.42, 0],
  ['LeftUpperArm', 'LeftShoulder', -0.175, 1.405, 0],
  ['LeftForeArm', 'LeftUpperArm', -0.235, 1.12, 0],
  ['LeftHand', 'LeftForeArm', -0.275, 0.85, 0],
  ['RightShoulder', 'Chest', 0.06, 1.42, 0],
  ['RightUpperArm', 'RightShoulder', 0.175, 1.405, 0],
  ['RightForeArm', 'RightUpperArm', 0.235, 1.12, 0],
  ['RightHand', 'RightForeArm', 0.275, 0.85, 0],
  ['LeftThigh', 'Hips', -0.085, 0.93, 0],
  ['LeftShin', 'LeftThigh', -0.09, 0.5, 0],
  ['LeftFoot', 'LeftShin', -0.09, 0.075, 0],
  ['RightThigh', 'Hips', 0.085, 0.93, 0],
  ['RightShin', 'RightThigh', 0.09, 0.5, 0],
  ['RightFoot', 'RightShin', 0.09, 0.075, 0],
];

const BONE_INDEX = Object.fromEntries(BONE_DEFS.map((d, i) => [d[0], i]));

function buildSkeleton() {
  const bones = BONE_DEFS.map(([name, , x, y, z]) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    return bone;
  });
  const byName = Object.fromEntries(bones.map((b, i) => [BONE_DEFS[i][0], b]));
  for (let i = 0; i < BONE_DEFS.length; i += 1) {
    const [, parent] = BONE_DEFS[i];
    if (!parent) continue;
    const p = byName[parent];
    const b = bones[i];
    const pd = BONE_DEFS[BONE_INDEX[parent]];
    const d = BONE_DEFS[i];
    b.position.set(d[2] - pd[2], d[3] - pd[3], d[4] - pd[4]);
    p.add(b);
  }
  return { bones, root: bones[0] };
}

/* ------------------------------------------------------------------ */
/*  颜色 / 权重 / 几何工具                                              */
/* ------------------------------------------------------------------ */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

function hex(color) {
  const c = new THREE.Color(color);
  return [c.r, c.g, c.b];
}
function mixColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function shade(color, k) {
  return [clamp01(color[0] * k), clamp01(color[1] * k), clamp01(color[2] * k)];
}

/** 沿骨骼链做平滑权重分配：stops 按 at 从高到低排列。 */
function chainWeights(v, stops) {
  if (v >= stops[0].at) return [[stops[0].bone, 1]];
  const last = stops[stops.length - 1];
  if (v <= last.at) return [[last.bone, 1]];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (v <= a.at && v >= b.at) {
      const t = smoothstep((a.at - v) / (a.at - b.at));
      return [
        [a.bone, 1 - t],
        [b.bone, t],
      ];
    }
  }
  return [[last.bone, 1]];
}

function normalizeWeights(pairs) {
  const merged = new Map();
  for (const [bone, w] of pairs) {
    if (w <= 0.0001) continue;
    merged.set(bone, (merged.get(bone) ?? 0) + w);
  }
  const sorted = [...merged.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = sorted.reduce((s, [, w]) => s + w, 0) || 1;
  return sorted.map(([bone, w]) => [bone, w / total]);
}

function assignWeights(geo, weightFn) {
  const pos = geo.attributes.position;
  const count = pos.count;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const pairs = normalizeWeights(weightFn(x, y, z));
    for (let k = 0; k < 4; k += 1) {
      const entry = pairs[k];
      skinIndex[i * 4 + k] = entry ? BONE_INDEX[entry[0]] : 0;
      skinWeight[i * 4 + k] = entry ? entry[1] : 0;
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  return geo;
}

function addColor(geo, colorFn) {
  const pos = geo.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const c = typeof colorFn === 'function' ? colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), i) : colorFn;
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function stripUV(geo) {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('uv1');
  geo.deleteAttribute('uv2');
  return geo;
}

/** Catmull-Rom 标量采样：u ∈ [0,1] 均匀跨过所有控制点（用于肢体折线）。 */
function sampleScalar(values, u) {
  const n = values.length;
  if (n === 1) return values[0];
  const f = clamp01(u) * (n - 1);
  const i = Math.min(n - 2, Math.floor(f));
  const t = f - i;
  const p0 = values[Math.max(0, i - 1)];
  const p1 = values[i];
  const p2 = values[i + 1];
  const p3 = values[Math.min(n - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/**
 * 按高度 y 采样截面 profile（控制点按 y 从高到低排列）。
 * rx / rz / cz / cx 用 Catmull-Rom 平滑；gap（前中开口半角）用分段线性避免过冲。
 */
function sampleProfile(profile, y, key) {
  const n = profile.length;
  const first = profile[0][key] ?? 0;
  const last = profile[n - 1][key] ?? 0;
  if (y >= profile[0].y) return first;
  if (y <= profile[n - 1].y) return last;
  let i = 0;
  while (i < n - 2 && y < profile[i + 1].y) i += 1;
  const y1 = profile[i].y;
  const y2 = profile[i + 1].y;
  const t = (y1 - y) / Math.max(1e-6, y1 - y2);
  const p1 = profile[i][key] ?? 0;
  const p2 = profile[i + 1][key] ?? 0;
  if (key === 'gap') return p1 + (p2 - p1) * t;
  const p0 = i > 0 ? (profile[i - 1][key] ?? 0) : p1;
  const p3 = i < n - 2 ? (profile[i + 2][key] ?? 0) : p2;
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** 服装前 / 后表面在 (x, y) 处的 z 坐标（用来把纽扣、口袋、翻领贴到衣片上）。 */
function frontZ(profile, x, y, lift = 0) {
  const rx = sampleProfile(profile, y, 'rx');
  const rz = sampleProfile(profile, y, 'rz');
  const cz = sampleProfile(profile, y, 'cz');
  const cx = sampleProfile(profile, y, 'cx');
  const k = Math.max(0.02, 1 - ((x - cx) / Math.max(1e-4, rx)) ** 2);
  return cz + rz * Math.sqrt(k) + lift;
}
function backZ(profile, x, y, lift = 0) {
  const rx = sampleProfile(profile, y, 'rx');
  const rz = sampleProfile(profile, y, 'rz');
  const cz = sampleProfile(profile, y, 'cz');
  const cx = sampleProfile(profile, y, 'cx');
  const k = Math.max(0.02, 1 - ((x - cx) / Math.max(1e-4, rx)) ** 2);
  return cz - rz * Math.sqrt(k) - lift;
}

/** 分段线性函数采样：[[y, value], ...] 按 y 从高到低。 */
function piecewise(stops, y) {
  if (y >= stops[0][0]) return stops[0][1];
  const last = stops[stops.length - 1];
  if (y <= last[0]) return last[1];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (y <= a[0] && y >= b[0]) {
      const t = (a[0] - y) / Math.max(1e-6, a[0] - b[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return last[1];
}

function scaleProfile(profile, k, dz = 0) {
  return profile.map((p) => ({ ...p, rx: p.rx * k, rz: p.rz * k, cz: (p.cz ?? 0) + dz }));
}

/** 椭圆截面闭合管（用于颈、腰带等小部件），顶点顺序 = row * segments + col。 */
function makeTube(profile, rings, segments, colorFn) {
  const ys = profile.map((p) => p.y);
  const rxs = profile.map((p) => p.rx);
  const rzs = profile.map((p) => p.rz);
  const cxs = profile.map((p) => p.cx ?? 0);
  const czs = profile.map((p) => p.cz ?? 0);
  const positions = new Float32Array(rings * segments * 3);
  const colors = new Float32Array(rings * segments * 3);
  const rows = [];
  for (let r = 0; r < rings; r += 1) {
    const u = r / (rings - 1);
    const y = sampleScalar(ys, u);
    const rx = sampleScalar(rxs, u);
    const rz = sampleScalar(rzs, u);
    const cx = sampleScalar(cxs, u);
    const cz = sampleScalar(czs, u);
    rows.push({ u, y, rx, rz, cx, cz });
    for (let s = 0; s < segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const i = r * segments + s;
      positions[i * 3] = cx + rx * Math.sin(a);
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = cz + rz * Math.cos(a);
      const c = colorFn(rows[r], a, s);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
  }
  const indices = [];
  for (let r = 0; r < rings - 1; r += 1) {
    for (let s = 0; s < segments; s += 1) {
      const s2 = (s + 1) % segments;
      const a = r * segments + s;
      const b = r * segments + s2;
      const c = (r + 1) * segments + s;
      const d = (r + 1) * segments + s2;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, rows };
}

/**
 * 服装壳体（核心构建器）：支持前中开口 / 闭合、按角度变化的领口与下摆、按高度变化的开口宽度。
 *
 * 约定：
 * - 列参数 t = c / segments ∈ [0, 1]，名义角度 a0 = t * 2π（a0=0 正前 +Z，π/2 右侧 +X，π 背面）。
 * - 每一列先由 topY(a0) / hemY(a0) 决定上下缘，行 r 在两者间插值得到 y；
 * - 前中开口半角 gap(y) 由 profile 的 gap 控制点按 y 采样：开口时实际角度 a = gap + t * (2π - 2gap)，
 *   gap→0 时首尾两列在前中重合，形成门襟缝线；gap>0 时形成真实开口（V 领、开衫门襟）。
 * - 闭口（closed=true）时列数为 segments、首尾环绕；开口时列数为 segments + 1。
 * - 顶点顺序 = row * columns + col，与布料求解器约定一致。
 */
function makeShell({ profile, rings, segments, closed = false, topY, hemY, fold, color }) {
  const columns = closed ? segments : segments + 1;
  const positions = new Float32Array(rings * columns * 3);
  const colors = new Float32Array(rings * columns * 3);
  const getTopY = typeof topY === 'function' ? topY : () => topY;
  const getHemY = typeof hemY === 'function' ? hemY : () => hemY;
  const rowY = [];
  for (let r = 0; r < rings; r += 1) {
    const v = r / (rings - 1);
    let sumY = 0;
    for (let c = 0; c < columns; c += 1) {
      const t = c / segments;
      const a0 = t * Math.PI * 2;
      const yT = getTopY(a0);
      const yB = getHemY(a0);
      const y = yT + (yB - yT) * v;
      // gap 可为负：表示前中两片衣襟互相叠压（叠门），避免正中间露出一条缝隙
      const gap = closed ? 0 : sampleProfile(profile, y, 'gap');
      const a = closed ? a0 : gap + t * (Math.PI * 2 - 2 * gap);
      const rx = Math.max(0.004, sampleProfile(profile, y, 'rx'));
      const rz = Math.max(0.004, sampleProfile(profile, y, 'rz'));
      const cz = sampleProfile(profile, y, 'cz');
      const cx = sampleProfile(profile, y, 'cx');
      const f = fold ? fold(a, y, t, v) : 1;
      const i = r * columns + c;
      positions[i * 3] = cx + rx * f * Math.sin(a);
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = cz + rz * f * Math.cos(a);
      const col = color({ y, a, t, v, r, c, gap, edge: !closed && (c === 0 || c === columns - 1) });
      colors[i * 3] = col[0];
      colors[i * 3 + 1] = col[1];
      colors[i * 3 + 2] = col[2];
      sumY += y;
    }
    rowY.push(sumY / columns);
  }
  const indices = [];
  for (let r = 0; r < rings - 1; r += 1) {
    const span = closed ? segments : columns - 1;
    for (let c = 0; c < span; c += 1) {
      const c2 = closed ? (c + 1) % columns : c + 1;
      const a = r * columns + c;
      const b = r * columns + c2;
      const cc = (r + 1) * columns + c;
      const d = (r + 1) * columns + c2;
      indices.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const pt = (r, c) => {
    const i = r * columns + c;
    return [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  };
  const edgePoints = (c) => {
    const out = [];
    for (let r = 0; r < rings; r += 1) out.push(pt(r, c));
    return out;
  };
  const rowPoints = (r) => {
    const out = [];
    for (let c = 0; c < columns; c += 1) out.push(pt(r, c));
    return out;
  };
  return {
    geo,
    columns,
    rowY,
    edges: { left: edgePoints(0), right: edgePoints(columns - 1), top: rowPoints(0), hem: rowPoints(rings - 1) },
  };
}

/** 沿空间折线生成圆形截面肢体（手臂 / 腿 / 袖子）。 */
function makeLimbTube(points, radii, rings, segments, colorFn) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const zs = points.map((p) => p[2]);
  const positions = new Float32Array(rings * segments * 3);
  const colors = new Float32Array(rings * segments * 3);
  for (let r = 0; r < rings; r += 1) {
    const u = r / (rings - 1);
    const p = new THREE.Vector3(sampleScalar(xs, u), sampleScalar(ys, u), sampleScalar(zs, u));
    const eps = 0.01;
    const pNext = new THREE.Vector3(
      sampleScalar(xs, Math.min(1, u + eps)),
      sampleScalar(ys, Math.min(1, u + eps)),
      sampleScalar(zs, Math.min(1, u + eps)),
    );
    const pPrev = new THREE.Vector3(
      sampleScalar(xs, Math.max(0, u - eps)),
      sampleScalar(ys, Math.max(0, u - eps)),
      sampleScalar(zs, Math.max(0, u - eps)),
    );
    const tangent = pNext.sub(pPrev).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 0, 1)).normalize();
    const front = new THREE.Vector3(0, 0, 1);
    const radius = sampleScalar(radii, u);
    for (let s = 0; s < segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const i = r * segments + s;
      positions[i * 3] = p.x + side.x * Math.cos(a) * radius + front.x * Math.sin(a) * radius;
      positions[i * 3 + 1] = p.y + side.y * Math.cos(a) * radius + front.y * Math.sin(a) * radius;
      positions[i * 3 + 2] = p.z + side.z * Math.cos(a) * radius + front.z * Math.sin(a) * radius;
      const c = colorFn(p.y, a, s, u);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
  }
  const indices = [];
  for (let r = 0; r < rings - 1; r += 1) {
    for (let s = 0; s < segments; s += 1) {
      const s2 = (s + 1) % segments;
      const a = r * segments + s;
      const b = r * segments + s2;
      const c = (r + 1) * segments + s;
      const d = (r + 1) * segments + s2;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeEllipsoid(center, radii, color, segs = 18) {
  const geo = new THREE.SphereGeometry(1, segs, Math.max(8, Math.round(segs * 0.7)));
  geo.scale(radii[0], radii[1], radii[2]);
  geo.translate(center[0], center[1], center[2]);
  stripUV(geo);
  addColor(geo, color);
  return geo;
}

function makeBox(center, size, rotation, color) {
  const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (rotation) {
    const e = new THREE.Euler(rotation[0], rotation[1], rotation[2]);
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e));
  }
  geo.translate(center[0], center[1], center[2]);
  stripUV(geo);
  addColor(geo, color);
  return geo;
}

function makeSphere(center, radius, color, segs = 12) {
  const geo = new THREE.SphereGeometry(radius, segs, Math.max(6, Math.round(segs * 0.7)));
  geo.translate(center[0], center[1], center[2]);
  stripUV(geo);
  addColor(geo, color);
  return geo;
}

function makeCurveTube(points, radius, color, tubularSegments = 16, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 7, closed);
  stripUV(geo);
  addColor(geo, color);
  return geo;
}

/**
 * 有厚度的带状网格（翻领、领口滚边、门襟、腰带尾、口袋盖、肩章、肩带…）：
 * 沿折线 points 扫掠一个 宽 × 厚 的矩形截面，outFn(x,y,z,i) 给出带子「朝外」的法线方向。
 */
function makeRibbon(points, widthSpec, thickness, color, outFn, opts = {}) {
  const n = points.length;
  const P = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const positions = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i < n; i += 1) {
    const prev = P[Math.max(0, i - 1)];
    const next = P[Math.min(n - 1, i + 1)];
    const T = next.clone().sub(prev);
    if (T.lengthSq() < 1e-10) T.set(0, -1, 0);
    T.normalize();
    const N = new THREE.Vector3(...outFn(P[i].x, P[i].y, P[i].z, i));
    N.addScaledVector(T, -N.dot(T));
    if (N.lengthSq() < 1e-8) N.set(0, 0, 1);
    N.normalize();
    const S = new THREE.Vector3().crossVectors(T, N).normalize();
    const w = Array.isArray(widthSpec) ? widthSpec[Math.min(i, widthSpec.length - 1)] : widthSpec;
    const t = thickness;
    const c = typeof color === 'function' ? color(P[i].x, P[i].y, P[i].z, i) : color;
    const corners = [
      P[i].clone().addScaledVector(S, -w / 2).addScaledVector(N, t / 2),
      P[i].clone().addScaledVector(S, w / 2).addScaledVector(N, t / 2),
      P[i].clone().addScaledVector(S, w / 2).addScaledVector(N, -t / 2),
      P[i].clone().addScaledVector(S, -w / 2).addScaledVector(N, -t / 2),
    ];
    for (const v of corners) {
      positions.push(v.x, v.y, v.z);
      colors.push(c[0], c[1], c[2]);
    }
  }
  for (let i = 0; i < n - 1; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const k2 = (k + 1) % 4;
      const a = i * 4 + k;
      const b = i * 4 + k2;
      const c = (i + 1) * 4 + k;
      const d = (i + 1) * 4 + k2;
      indices.push(a, c, b, b, c, d);
    }
  }
  const e = (n - 1) * 4;
  if (opts.caps !== false) {
    indices.push(0, 1, 2, 0, 2, 3);
    indices.push(e, e + 2, e + 1, e, e + 3, e + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 取折线中若干索引点（避免缎带控制点过密）。 */
function pickPoints(list, step = 1) {
  const out = [];
  for (let i = 0; i < list.length; i += step) out.push(list[i]);
  if (out[out.length - 1] !== list[list.length - 1]) out.push(list[list.length - 1]);
  return out;
}

/** 把点列沿径向（绕 Y 轴）外推一段距离。 */
function pushOut(points, dist, cx = 0, cz = 0) {
  return points.map((p) => {
    const dx = p[0] - cx;
    const dz = p[2] - cz;
    const len = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / len) * dist, p[1], p[2] + (dz / len) * dist];
  });
}

/* ------------------------------------------------------------------ */
/*  权重函数                                                            */
/* ------------------------------------------------------------------ */

const SIDE_BONES = {
  L: { shoulder: 'LeftShoulder', upper: 'LeftUpperArm', fore: 'LeftForeArm', hand: 'LeftHand', thigh: 'LeftThigh', shin: 'LeftShin', foot: 'LeftFoot' },
  R: { shoulder: 'RightShoulder', upper: 'RightUpperArm', fore: 'RightForeArm', hand: 'RightHand', thigh: 'RightThigh', shin: 'RightShin', foot: 'RightFoot' },
};

const torsoWeight = (x, y) => {
  const base = chainWeights(y, [
    { bone: 'Neck', at: 1.5 },
    { bone: 'Chest', at: 1.33 },
    { bone: 'Spine', at: 1.1 },
    { bone: 'Hips', at: 0.96 },
  ]);
  const pairs = [...base];
  const outer = smoothstep((Math.abs(x) - 0.12) / 0.07) * smoothstep((y - 1.33) / 0.1) * 0.55;
  if (outer > 0) {
    const bone = x < 0 ? 'LeftShoulder' : 'RightShoulder';
    pairs.forEach((p) => (p[1] *= 1 - outer));
    pairs.push([bone, outer]);
  }
  return pairs;
};

const neckWeight = (x, y) =>
  chainWeights(y, [
    { bone: 'Head', at: 1.58 },
    { bone: 'Neck', at: 1.48 },
    { bone: 'Chest', at: 1.4 },
  ]);

const armWeight = (side) => (x, y) => {
  const b = SIDE_BONES[side];
  return chainWeights(y, [
    { bone: b.shoulder, at: 1.44 },
    { bone: b.upper, at: 1.28 },
    { bone: b.fore, at: 1.0 },
    { bone: b.hand, at: 0.78 },
  ]);
};

const legWeight = (side) => (x, y) => {
  const b = SIDE_BONES[side];
  return chainWeights(y, [
    { bone: 'Hips', at: 1.0 },
    { bone: b.thigh, at: 0.72 },
    { bone: b.shin, at: 0.3 },
    { bone: b.foot, at: 0.04 },
  ]);
};

/** 服装躯干部分：上身跟随脊柱/胸/颈，下摆跟随髋部并带一点大腿影响。 */
const garmentTorsoWeight = (x, y) => {
  const base = chainWeights(y, [
    { bone: 'Neck', at: 1.52 },
    { bone: 'Chest', at: 1.34 },
    { bone: 'Spine', at: 1.12 },
    { bone: 'Hips', at: 0.98 },
  ]);
  const pairs = [...base];
  const outer = smoothstep((Math.abs(x) - 0.12) / 0.08) * smoothstep((y - 1.33) / 0.1) * 0.45;
  if (outer > 0) {
    const bone = x < 0 ? 'LeftShoulder' : 'RightShoulder';
    pairs.forEach((p) => (p[1] *= 1 - outer));
    pairs.push([bone, outer]);
  }
  if (y < 0.98) {
    const k = smoothstep((0.98 - y) / 0.34) * 0.42;
    const side = smoothstep((x + 0.07) / 0.14);
    pairs.forEach((p) => (p[1] *= 1 - k));
    pairs.push(['LeftThigh', k * (1 - side)]);
    pairs.push(['RightThigh', k * side]);
  }
  return pairs;
};

/* ------------------------------------------------------------------ */
/*  模特「林汐」：身材 / 五官 / 发型 / 基础内搭                          */
/* ------------------------------------------------------------------ */

const SKIN = hex('#e6c0a3');
const SKIN_DEEP = hex('#d2a184');
const HAIR = hex('#2a211c');
const HAIR_HI = hex('#46342a');
const LASH = hex('#2a1e18');
const LIP = hex('#c68078');
const LIP_DEEP = hex('#b06a63');
const IVORY = hex('#ece3d5');
const IVORY_DEEP = hex('#d6c9b6');
const EYE_WHITE = hex('#f8f4ee');
const IRIS = hex('#4a3428');
const PUPIL = hex('#1a1310');

/** 模特躯干截面（y 从颈根到胯底）。服装 profile 与布料碰撞椭圆都以它为基准外扩。 */
const BODY_TORSO = [
  { y: 1.5, rx: 0.054, rz: 0.05 },
  { y: 1.475, rx: 0.126, rz: 0.07 },
  { y: 1.445, rx: 0.168, rz: 0.086 },
  { y: 1.4, rx: 0.165, rz: 0.096 },
  { y: 1.34, rx: 0.154, rz: 0.108, cz: 0.004 },
  { y: 1.29, rx: 0.149, rz: 0.118, cz: 0.012 },
  { y: 1.21, rx: 0.13, rz: 0.1, cz: 0.006 },
  { y: 1.13, rx: 0.109, rz: 0.083 },
  { y: 1.06, rx: 0.126, rz: 0.095 },
  { y: 1.0, rx: 0.151, rz: 0.111 },
  { y: 0.94, rx: 0.166, rz: 0.121 },
  { y: 0.87, rx: 0.157, rz: 0.114 },
  { y: 0.8, rx: 0.115, rz: 0.093 },
];

/** 手臂中心线（模特手臂与袖子共用，保证袖子套在手臂上）。 */
const ARM_CENTER = (sx) => [
  [sx * 0.148, 1.414, 0.0],
  [sx * 0.172, 1.396, 0.0],
  [sx * 0.192, 1.34, 0.0],
  [sx * 0.206, 1.26, 0.004],
  [sx * 0.22, 1.19, 0.01],
  [sx * 0.234, 1.12, 0.016],
  [sx * 0.244, 1.05, 0.02],
  [sx * 0.254, 0.985, 0.024],
  [sx * 0.263, 0.92, 0.026],
  [sx * 0.272, 0.855, 0.026],
];

const HEAD = { cx: 0, cy: 1.665, cz: 0.012, rx: 0.09, ry: 0.118, rz: 0.1 };
function headZ(x, y, lift = 0) {
  const k = Math.max(0, 1 - ((x - HEAD.cx) / HEAD.rx) ** 2 - ((y - HEAD.cy) / HEAD.ry) ** 2);
  return HEAD.cz + HEAD.rz * Math.sqrt(k) + lift;
}
const HAIR_CAP = { cx: 0, cy: 1.672, cz: 0.006, rx: 0.097, ry: 0.13, rz: 0.109 };
function hairZ(x, y, lift = 0) {
  const k = Math.max(0, 1 - ((x - HAIR_CAP.cx) / HAIR_CAP.rx) ** 2 - ((y - HAIR_CAP.cy) / HAIR_CAP.ry) ** 2);
  return HAIR_CAP.cz + HAIR_CAP.rz * Math.sqrt(k) + lift;
}

function buildModelParts() {
  const parts = [];
  const headOnly = () => [['Head', 1]];

  /* 1. 躯干（肤色，从颈根到胯底） */
  const torso = makeShell({
    profile: BODY_TORSO,
    rings: 52,
    segments: 56,
    closed: true,
    topY: 1.5,
    hemY: 0.8,
    color: ({ y, a }) => {
      const front = Math.max(0, Math.cos(a));
      const collar = 0.05 * front * Math.exp(-((y - 1.44) ** 2) / 0.002);
      const chest = 0.035 * front * Math.exp(-((y - 1.3) ** 2) / 0.008);
      const waistShade = 1 - 0.05 * Math.exp(-((y - 1.13) ** 2) / 0.003);
      return shade(mixColor(SKIN, [0.86, 0.6, 0.52], collar + chest), waistShade);
    },
  });
  assignWeights(torso.geo, torsoWeight);
  parts.push(torso.geo);

  /* 2. 基础内搭：象牙色修身连体打底（让开衫 / 风衣翻领 / 吊带裙穿在身上时里面不是「裸模」） */
  const baseProfile = BODY_TORSO.map((p) => ({ ...p, rx: p.rx + 0.006, rz: p.rz + 0.006 }));
  const baseTop = (a) => 1.328 - 0.028 * Math.cos(a) ** 2;
  const base = makeShell({
    profile: baseProfile,
    rings: 40,
    segments: 56,
    closed: true,
    topY: baseTop,
    hemY: 0.8,
    color: ({ y, a, v }) => {
      const front = Math.max(0, Math.cos(a));
      let c = mixColor(IVORY, [1, 0.98, 0.94], 0.35 * front * (1 - v * 0.6));
      c = shade(c, 1 - 0.07 * Math.exp(-((y - 1.2) ** 2) / 0.0025)); // 胸下阴影
      c = shade(c, 1 - 0.05 * Math.exp(-((y - 1.13) ** 2) / 0.002)); // 腰部收省
      if (y < 0.86) c = mixColor(c, IVORY_DEEP, smoothstep((0.86 - y) / 0.06) * 0.5);
      return c;
    },
  });
  assignWeights(base.geo, garmentTorsoWeight);
  parts.push(base.geo);
  // 领口 / 下摆滚边
  parts.push(assignWeights(makeCurveTube(base.edges.top, 0.0046, IVORY_DEEP, 72, true), garmentTorsoWeight));
  parts.push(assignWeights(makeCurveTube(base.edges.hem, 0.0042, IVORY_DEEP, 72, true), garmentTorsoWeight));
  // 肩带：贴着身体表面（前胸 → 肩顶 → 后背）连续走一圈，不能埋进皮肤里
  for (const sx of [-1, 1]) {
    const x = sx * 0.076;
    const surf = (y, lift) => frontZ(baseProfile, x, y, lift);
    const backSurf = (y, lift) => backZ(baseProfile, x, y, lift);
    const pts = [
      [x, 1.301, surf(1.301, 0.003)],
      [x, 1.35, surf(1.35, 0.004)],
      [x, 1.4, surf(1.4, 0.004)],
      [x, 1.445, surf(1.445, 0.004)],
      [x, 1.478, surf(1.478, 0.004)],
      [x, 1.494, 0.006],
      [x, 1.478, backSurf(1.478, 0.004)],
      [x, 1.445, backSurf(1.445, 0.004)],
      [x, 1.4, backSurf(1.4, 0.004)],
      [x, 1.35, backSurf(1.35, 0.004)],
      [x, 1.301, backSurf(1.301, 0.003)],
    ];
    parts.push(
      assignWeights(
        makeRibbon(pts, 0.018, 0.0055, IVORY, (px, py, pz) => [px, py < 1.49 ? (py < 1.42 ? 0.15 : 0.5) : 1, pz]),
        garmentTorsoWeight,
      ),
    );
  }

  /* 3. 颈部 */
  const neck = makeTube(
    [
      { y: 1.59, rx: 0.047, rz: 0.045 },
      { y: 1.545, rx: 0.046, rz: 0.044 },
      { y: 1.5, rx: 0.05, rz: 0.047 },
      { y: 1.45, rx: 0.058, rz: 0.054 },
    ],
    8,
    26,
    () => SKIN,
  );
  assignWeights(neck.geo, neckWeight);
  parts.push(neck.geo);

  /* 4. 头部（球体变形出下颌 / 下巴） */
  {
    const geo = new THREE.SphereGeometry(1, 40, 30);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const nx = pos.getX(i);
      const ny = pos.getY(i);
      const nz = pos.getZ(i);
      let x = nx * HEAD.rx;
      let y = ny * HEAD.ry;
      let z = nz * HEAD.rz;
      if (ny < 0) {
        const f = 1 - 0.3 * Math.pow(-ny, 1.45);
        x *= f;
        z *= f;
      }
      if (nz > 0 && ny < -0.05) z += 0.007 * (1 + ny); // 下巴略前凸
      if (nz > 0 && ny > 0.2) z -= 0.004 * ny; // 额头略收
      pos.setXYZ(i, x + HEAD.cx, y + HEAD.cy, z + HEAD.cz);
    }
    stripUV(geo);
    geo.computeVertexNormals();
    addColor(geo, (x, y) => {
      const cheek = Math.exp(-(((Math.abs(x) - 0.052) ** 2) / 0.0007 + ((y - 1.642) ** 2) / 0.0005)) * 0.14;
      return mixColor(SKIN, [0.9, 0.56, 0.48], cheek);
    });
    assignWeights(geo, headOnly);
    parts.push(geo);
  }

  /* 5. 五官 */
  // 耳朵
  for (const sx of [-1, 1]) {
    parts.push(assignWeights(makeEllipsoid([sx * 0.089, 1.667, 0.002], [0.008, 0.024, 0.014], SKIN_DEEP, 12), headOnly));
  }
  // 眼睛：眼白 + 虹膜 + 瞳孔 + 高光 + 上眼线 + 眉毛
  for (const sx of [-1, 1]) {
    const ex = sx * 0.0365;
    const ey = 1.679;
    const ez = headZ(ex, ey);
    parts.push(assignWeights(makeEllipsoid([ex, ey, ez - 0.0035], [0.0165, 0.0082, 0.006], EYE_WHITE, 14), headOnly));
    parts.push(assignWeights(makeEllipsoid([ex - sx * 0.0015, ey, ez + 0.0006], [0.0078, 0.0078, 0.0042], IRIS, 14), headOnly));
    parts.push(assignWeights(makeEllipsoid([ex - sx * 0.0015, ey, ez + 0.0032], [0.0036, 0.0036, 0.0026], PUPIL, 10), headOnly));
    parts.push(assignWeights(makeSphere([ex + 0.0026, ey + 0.0022, ez + 0.0052], 0.0017, EYE_WHITE, 8), headOnly));
    parts.push(assignWeights(makeEllipsoid([ex, ey + 0.0082, ez + 0.0004], [0.019, 0.0031, 0.0042], LASH, 12), headOnly));
    const brow = new THREE.SphereGeometry(1, 12, 8);
    brow.scale(0.0205, 0.0032, 0.0042);
    brow.rotateZ(sx * -0.11);
    brow.translate(sx * 0.0375, 1.7065, headZ(sx * 0.0375, 1.7065) + 0.0008);
    stripUV(brow);
    addColor(brow, hex('#3d2c23'));
    parts.push(assignWeights(brow, headOnly));
  }
  // 鼻子
  parts.push(assignWeights(makeEllipsoid([0, 1.655, headZ(0, 1.655) + 0.001], [0.008, 0.019, 0.011], mixColor(SKIN, SKIN_DEEP, 0.28), 12), headOnly));
  parts.push(assignWeights(makeSphere([0, 1.642, headZ(0, 1.642) + 0.0035], 0.0088, mixColor(SKIN, SKIN_DEEP, 0.22), 12), headOnly));
  // 嘴唇
  parts.push(assignWeights(makeEllipsoid([0, 1.6205, headZ(0, 1.6205) + 0.0005], [0.0205, 0.0042, 0.006], LIP, 14), headOnly));
  parts.push(assignWeights(makeEllipsoid([0, 1.6125, headZ(0, 1.6125) + 0.0012], [0.0175, 0.0052, 0.0066], LIP_DEEP, 14), headOnly));

  /* 6. 头发：贴合头型的发帽（偏分）+ 两侧发绺 + 低发髻 */
  {
    const rows = 20;
    const cols = 46;
    const positions = new Float32Array(rows * cols * 3);
    const colors = new Float32Array(rows * cols * 3);
    for (let r = 0; r < rows; r += 1) {
      for (let s = 0; s < cols; s += 1) {
        const phi = (s / cols) * Math.PI * 2; // 0 = 正面 +Z
        const back = 0.5 - 0.5 * Math.cos(phi); // 0 前 → 1 后
        // 偏分：左侧（x<0）发际线略低，右侧略高，形成侧分刘海
        const part = Math.sin(phi) < 0 ? 0.1 : -0.06;
        const maxTheta = 0.98 + 1.05 * smoothstep(back * 1.18) + part * Math.max(0, 1 - back * 2.2);
        const theta = (r / (rows - 1)) * maxTheta;
        const i = r * cols + s;
        const puff = 1 + 0.06 * Math.max(0, 1 - back * 1.6) * Math.sin(Math.min(1, theta / Math.max(0.2, maxTheta)) * Math.PI);
        positions[i * 3] = Math.sin(theta) * Math.sin(phi) * HAIR_CAP.rx * puff + HAIR_CAP.cx;
        positions[i * 3 + 1] = Math.cos(theta) * HAIR_CAP.ry * (1 + 0.035 * Math.max(0, 1 - back * 1.6)) + HAIR_CAP.cy;
        positions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * HAIR_CAP.rz * puff + HAIR_CAP.cz;
        const strand = 0.5 + 0.5 * Math.sin(phi * 13 + theta * 5);
        const c = mixColor(HAIR, HAIR_HI, strand * 0.5);
        colors[i * 3] = c[0];
        colors[i * 3 + 1] = c[1];
        colors[i * 3 + 2] = c[2];
      }
    }
    const indices = [];
    for (let r = 0; r < rows - 1; r += 1) {
      for (let s = 0; s < cols; s += 1) {
        const s2 = (s + 1) % cols;
        const a = r * cols + s;
        const b = r * cols + s2;
        const c = (r + 1) * cols + s;
        const d = (r + 1) * cols + s2;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    assignWeights(geo, headOnly);
    parts.push(geo);
  }
  // 两侧发绺：从鬓角贴着脸侧扫向耳后，贴着发帽表面（不再从头顶竖起来）
  {
    const left = [
      [-0.05, 1.756, 0.074],
      [-0.082, 1.744, 0.058],
      [-0.098, 1.712, 0.032],
      [-0.1, 1.682, 0.01],
      [-0.088, 1.668, -0.03],
    ];
    const right = [
      [0.056, 1.752, 0.072],
      [0.085, 1.74, 0.056],
      [0.098, 1.708, 0.032],
      [0.1, 1.68, 0.01],
      [0.088, 1.666, -0.03],
    ];
    for (const pts of [left, right]) {
      const lock = makeLimbTube(
        pts.map((p) => [p[0], p[1], p[2]]),
        [0.008, 0.017, 0.019, 0.016, 0.008],
        12,
        12,
        (y) => mixColor(HAIR, HAIR_HI, 0.3 + 0.18 * Math.sin(y * 90)),
      );
      parts.push(assignWeights(lock, headOnly));
    }
  }
  // 低发髻（后脑偏下）+ 束发带
  parts.push(assignWeights(makeEllipsoid([0, 1.626, -0.108], [0.058, 0.052, 0.05], HAIR, 24), headOnly));
  parts.push(assignWeights(makeEllipsoid([0.01, 1.63, -0.142], [0.034, 0.032, 0.022], mixColor(HAIR, HAIR_HI, 0.4), 18), headOnly));
  parts.push(assignWeights(makeEllipsoid([0, 1.66, -0.088], [0.03, 0.012, 0.02], mixColor(HAIR, HAIR_HI, 0.55), 14), headOnly));

  /* 7. 手臂 + 手 */
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const pts = ARM_CENTER(sx);
    const radii = [0.058, 0.055, 0.048, 0.044, 0.04, 0.037, 0.035, 0.033, 0.03, 0.026];
    const arm = makeLimbTube(pts, radii, 28, 20, (y) => (y < 0.9 ? mixColor(SKIN, SKIN_DEEP, 0.18) : SKIN));
    assignWeights(arm, armWeight(side));
    parts.push(arm);
    parts.push(assignWeights(makeEllipsoid([sx * 0.162, 1.402, 0], [0.054, 0.042, 0.053], SKIN, 18), armWeight(side)));
    // 手：手掌 + 拇指
    const palm = new THREE.SphereGeometry(1, 16, 12);
    palm.scale(0.023, 0.06, 0.016);
    palm.rotateZ(sx * -0.13);
    palm.translate(sx * 0.279, 0.797, 0.03);
    stripUV(palm);
    palm.computeVertexNormals();
    addColor(palm, SKIN);
    assignWeights(palm, armWeight(side));
    parts.push(palm);
    const thumb = new THREE.SphereGeometry(1, 12, 10);
    thumb.scale(0.01, 0.025, 0.011);
    thumb.rotateZ(sx * 0.42);
    thumb.translate(sx * 0.26, 0.812, 0.044);
    stripUV(thumb);
    thumb.computeVertexNormals();
    addColor(thumb, SKIN);
    assignWeights(thumb, armWeight(side));
    parts.push(thumb);
  }

  /* 8. 腿 + 脚 */
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const pts = [
      [sx * 0.084, 0.955, 0],
      [sx * 0.086, 0.88, 0.002],
      [sx * 0.088, 0.78, 0.006],
      [sx * 0.09, 0.64, 0.008],
      [sx * 0.09, 0.5, 0.006],
      [sx * 0.09, 0.4, 0.002],
      [sx * 0.09, 0.3, 0],
      [sx * 0.09, 0.19, 0.002],
      [sx * 0.09, 0.085, 0.004],
    ];
    const radii = [0.086, 0.083, 0.075, 0.064, 0.052, 0.05, 0.047, 0.036, 0.03];
    const leg = makeLimbTube(pts, radii, 34, 22, (y) => (y < 0.16 ? mixColor(SKIN, SKIN_DEEP, 0.2) : SKIN));
    assignWeights(leg, legWeight(side));
    parts.push(leg);
    const foot = new THREE.SphereGeometry(1, 18, 12);
    foot.scale(0.042, 0.035, 0.108);
    foot.rotateY(sx * 0.08);
    foot.translate(sx * 0.092, 0.034, 0.05);
    stripUV(foot);
    foot.computeVertexNormals();
    addColor(foot, SKIN);
    assignWeights(foot, legWeight(side));
    parts.push(foot);
    parts.push(assignWeights(makeEllipsoid([sx * 0.092, 0.042, -0.018], [0.034, 0.038, 0.034], SKIN, 14), legWeight(side)));
  }

  return parts;
}

/* ------------------------------------------------------------------ */
/*  服装                                                                */
/* ------------------------------------------------------------------ */

/** 袖子：沿手臂中心线生成袖管 + 肩头 + 袖口（罗纹 / 袖口带 / 袖克夫）。 */
function buildSleeves({ radii, colorFn, shoulderR, shoulderOffset = 0, cuff, rings = 22 }) {
  const parts = [];
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const pts = ARM_CENTER(sx);
    const sleeve = makeLimbTube(pts, radii, rings, 22, (y, a, s, u) => colorFn(y, a, s, side, u));
    assignWeights(sleeve, armWeight(side));
    parts.push(sleeve);
    // 肩缝：压扁的椭球，贴着袖管顶端与衣身肩线，避免「泡泡垫肩」
    const shoulder = makeEllipsoid(
      [sx * (0.164 + shoulderOffset), 1.404, 0],
      [shoulderR * 0.92, shoulderR * 0.6, shoulderR * 0.95],
      colorFn(1.42, 0, 0, side, 0),
      20,
    );
    assignWeights(shoulder, armWeight(side));
    parts.push(shoulder);
    if (cuff) {
      const wrist = [
        [sx * 0.265, 0.898, 0.026],
        [sx * 0.269, 0.875, 0.026],
        [sx * 0.274, 0.85, 0.026],
      ];
      const band = makeLimbTube(wrist, [cuff.radius, cuff.radius * 1.03, cuff.radius], 4, 22, () => cuff.color);
      assignWeights(band, armWeight(side));
      parts.push(band);
      if (cuff.button) {
        parts.push(assignWeights(makeSphere([sx * 0.3, 0.878, 0.05], 0.006, cuff.button, 8), armWeight(side)));
      }
    }
  }
  return parts;
}

function firstRowAtOrBelow(rowYs, y) {
  for (let i = 0; i < rowYs.length; i += 1) {
    if (rowYs[i] <= y) return i;
  }
  return rowYs.length - 1;
}

/* ------------------------------ 风衣 ------------------------------ */

function buildTrench() {
  const base = hex('#b98a5c');
  const baseHi = hex('#c79a6d');
  const dark = hex('#94673f');
  const darker = hex('#7c5432');
  const brass = hex('#c9a24b');

  const profile = [
    { y: 1.455, rx: 0.186, rz: 0.105, gap: 0.5 },
    { y: 1.43, rx: 0.19, rz: 0.112, gap: 0.46 },
    { y: 1.41, rx: 0.191, rz: 0.114, gap: 0.42 },
    { y: 1.35, rx: 0.186, rz: 0.126, cz: 0.006, gap: 0.32 },
    { y: 1.33, rx: 0.184, rz: 0.132, cz: 0.01, gap: 0.1 },
    { y: 1.305, rx: 0.182, rz: 0.136, cz: 0.012, gap: -0.026 },
    { y: 1.29, rx: 0.181, rz: 0.138, cz: 0.012, gap: -0.048 },
    { y: 1.21, rx: 0.167, rz: 0.124, cz: 0.006, gap: -0.048 },
    { y: 1.13, rx: 0.151, rz: 0.108, cz: 0.002, gap: -0.048 },
    { y: 1.07, rx: 0.157, rz: 0.116, gap: -0.048 },
    { y: 1.0, rx: 0.185, rz: 0.134, gap: -0.048 },
    { y: 0.9, rx: 0.211, rz: 0.155, gap: -0.048 },
    { y: 0.75, rx: 0.237, rz: 0.175, gap: -0.048 },
    { y: 0.6, rx: 0.257, rz: 0.19, gap: -0.048 },
  ];
  const rings = 36;
  const segments = 52;
  const simStartY = 0.86;
  const topY = (a) => 1.455 - 0.026 * Math.max(0, Math.cos(a)) ** 3;
  const shell = makeShell({
    profile,
    rings,
    segments,
    closed: false,
    topY,
    hemY: 0.6,
    fold: (a, y, t, v) => 1 + 0.016 * v * v * Math.sin(a * 7 + 1.1) + 0.005 * v * Math.sin(a * 13 + 0.4),
    color: ({ y, a, t, v }) => {
      const front = Math.max(0, Math.cos(a));
      let c = mixColor(base, baseHi, 0.22 * front * (1 - v * 0.5));
      if (t < 0.03) c = shade(c, 0.94);
      if (t > 0.97) c = shade(c, 0.94);
      if (y < 0.72) c = mixColor(c, darker, smoothstep((0.72 - y) / 0.12) * 0.28);
      if (Math.abs(Math.sin(a * 26)) < 0.08) c = shade(c, 0.972); // 细竖纹
      return c;
    },
  });
  assignWeights(shell.geo, garmentTorsoWeight);
  const parts = [shell.geo];

  const closureRow = firstRowAtOrBelow(shell.rowY, 1.31);

  // 翻领：沿 V 形门襟上缘向外翻折的宽驳领
  for (const edge of [shell.edges.left, shell.edges.right]) {
    const seg = pickPoints(edge.slice(0, closureRow + 1), 2);
    const pts = pushOut(seg, 0.009);
    const n = pts.length;
    const widths = pts.map((_, i) => 0.03 + 0.038 * (i / Math.max(1, n - 1)));
    parts.push(
      assignWeights(
        makeRibbon(pts, widths, 0.01, (x, y) => mixColor(base, baseHi, 0.3) , (x, y, z) => [x, 0, z]),
        garmentTorsoWeight,
      ),
    );
  }
  // 后领座
  {
    const top = shell.edges.top;
    const backPart = top.filter((_, i) => i / (top.length - 1) > 0.26 && i / (top.length - 1) < 0.74);
    parts.push(
      assignWeights(
        makeRibbon(pushOut(pickPoints(backPart, 2), 0.006), 0.046, 0.012, dark, (x, y, z) => [x, 0, z]),
        garmentTorsoWeight,
      ),
    );
  }
  // 胸前挡风片（右胸斜向叠片）
  {
    const xs = [0.118, 0.08, 0.04, 0.004, -0.02];
    const ys = [1.428, 1.408, 1.384, 1.36, 1.344];
    const pts = xs.map((x, i) => [x, ys[i], frontZ(profile, x, ys[i], 0.009)]);
    parts.push(
      assignWeights(
        makeRibbon(pts, [0.066, 0.062, 0.058, 0.052, 0.046], 0.01, dark, (x, y, z) => [x * 0.5, 0, 1]),
        garmentTorsoWeight,
      ),
    );
  }
  // 双排扣
  for (const bx of [-0.046, 0.046]) {
    for (const by of [1.33, 1.245, 1.16]) {
      parts.push(
        assignWeights(makeSphere([bx, by, frontZ(profile, bx, by, 0.006)], 0.0115, hex('#46301f'), 12), garmentTorsoWeight),
      );
    }
  }
  // 腰带 + 带扣 + 垂下的带尾
  const beltProfile = scaleProfile(profile, 1.034);
  const belt = makeShell({
    profile: beltProfile,
    rings: 6,
    segments,
    closed: false,
    topY: 1.118,
    hemY: 1.044,
    color: ({ y }) => mixColor(dark, darker, smoothstep((1.1 - y) / 0.06) * 0.5),
  });
  assignWeights(belt.geo, garmentTorsoWeight);
  parts.push(belt.geo);
  {
    const bz = frontZ(beltProfile, 0, 1.081, 0.006);
    parts.push(assignWeights(makeBox([0, 1.081, bz], [0.066, 0.052, 0.012], null, brass), garmentTorsoWeight));
    parts.push(assignWeights(makeBox([0, 1.081, bz + 0.007], [0.036, 0.026, 0.008], null, darker), garmentTorsoWeight));
    const tailPts = [
      [0.022, 1.062, frontZ(profile, 0.022, 1.062, 0.02)],
      [0.05, 1.02, frontZ(profile, 0.05, 1.02, 0.018)],
      [0.064, 0.965, frontZ(profile, 0.064, 0.965, 0.018)],
      [0.068, 0.92, frontZ(profile, 0.068, 0.92, 0.02)],
    ];
    parts.push(assignWeights(makeRibbon(tailPts, 0.052, 0.01, dark, (x, y, z) => [x * 0.5, 0, 1]), garmentTorsoWeight));
    parts.push(assignWeights(makeSphere([0.068, 0.905, frontZ(profile, 0.068, 0.905, 0.028)], 0.007, brass, 8), garmentTorsoWeight));
  }
  // 肩章
  for (const sx of [-1, 1]) {
    const pts = [
      [sx * 0.1, 1.456, 0.016],
      [sx * 0.132, 1.454, 0.01],
      [sx * 0.166, 1.45, 0.004],
    ];
    parts.push(assignWeights(makeRibbon(pts, 0.034, 0.008, dark, () => [0, 1, 0]), garmentTorsoWeight));
    parts.push(assignWeights(makeSphere([sx * 0.106, 1.463, 0.016], 0.006, brass, 8), garmentTorsoWeight));
  }
  // 口袋盖
  for (const sx of [-1, 1]) {
    const pts = [
      [sx * 0.062, 0.978, frontZ(profile, sx * 0.062, 0.978, 0.008)],
      [sx * 0.105, 0.97, frontZ(profile, sx * 0.105, 0.97, 0.008)],
      [sx * 0.148, 0.968, frontZ(profile, sx * 0.148, 0.968, 0.008)],
      [sx * 0.182, 0.976, frontZ(profile, sx * 0.182, 0.976, 0.008)],
    ];
    parts.push(assignWeights(makeRibbon(pts, 0.036, 0.01, dark, (x, y, z) => [x, 0, z]), garmentTorsoWeight));
  }
  // 袖子
  parts.push(
    ...buildSleeves({
      radii: [0.054, 0.07, 0.071, 0.068, 0.065, 0.062, 0.06, 0.059, 0.059, 0.061],
      shoulderR: 0.072,
      shoulderOffset: 0.002,
      colorFn: (y, a) => {
        if (y < 0.895) return dark;
        return Math.sin(a * 9) < -0.82 ? shade(base, 0.965) : base;
      },
      cuff: { radius: 0.0625, color: dark, button: brass },
    }),
  );

  return {
    id: 'trench',
    meshName: 'TrenchCoat',
    parts,
    material: { roughness: 0.86, metalness: 0.02 },
    meta: {
      rings,
      segments,
      columns: shell.columns,
      closed: false,
      simStartRow: firstRowAtOrBelow(shell.rowY, simStartY),
      simStartY,
      hemY: 0.6,
      topY: 1.455,
      tubeVertexCount: rings * shell.columns,
    },
  };
}

/* ------------------------------ 吊带裙 ------------------------------ */

function buildDress() {
  const base = hex('#1f7a52');
  const hi = hex('#2a9466');
  const deep = hex('#175c3e');

  const profile = [
    { y: 1.37, rx: 0.166, rz: 0.126, cz: 0.01 },
    { y: 1.3, rx: 0.164, rz: 0.132, cz: 0.014 },
    { y: 1.21, rx: 0.144, rz: 0.114, cz: 0.008 },
    { y: 1.13, rx: 0.124, rz: 0.098, cz: 0.002 },
    { y: 1.06, rx: 0.14, rz: 0.11 },
    { y: 1.0, rx: 0.164, rz: 0.126 },
    { y: 0.94, rx: 0.178, rz: 0.134 },
    { y: 0.87, rx: 0.17, rz: 0.128 },
    { y: 0.78, rx: 0.206, rz: 0.16 },
    { y: 0.66, rx: 0.246, rz: 0.188 },
    { y: 0.56, rx: 0.272, rz: 0.205 },
  ];
  const rings = 38;
  const segments = 56;
  const simStartY = 1.07;
  const topY = (a) => 1.368 - 0.068 * Math.cos(a) ** 2;
  const shell = makeShell({
    profile,
    rings,
    segments,
    closed: true,
    topY,
    hemY: 0.56,
    fold: (a, y, t, v) => 1 + 0.02 * v * v * Math.sin(a * 5 + 0.8) + 0.007 * v * Math.sin(a * 11 + 1.3),
    color: ({ y, a, v }) => {
      const front = Math.max(0, Math.cos(a));
      const sheen = 0.34 * front + 0.16 * Math.sin(a * 3 + v * 4.2);
      let c = mixColor(base, hi, clamp01(sheen * 0.62));
      if (y > 1.3) c = mixColor(c, deep, 0.32);
      if (y < 0.62) c = mixColor(c, deep, smoothstep((0.62 - y) / 0.08) * 0.3);
      if (Math.abs(Math.sin(a * 19 + v * 3)) < 0.07) c = shade(c, 0.97); // 斜裁细纹
      return c;
    },
  });
  assignWeights(shell.geo, garmentTorsoWeight);
  const parts = [shell.geo];

  // 吊带：从前领口上角越过肩头到后背
  for (const sx of [-1, 1]) {
    const xf = sx * 0.102;
    const xb = sx * 0.1;
    const yFront = topY(Math.asin(Math.min(0.95, 0.102 / 0.166))) - 0.004;
    const yBack = topY(Math.PI - Math.asin(Math.min(0.95, 0.1 / 0.166))) - 0.004;
    const pts = [
      [xf, yFront, frontZ(profile, xf, yFront, 0.004)],
      [xf + sx * 0.002, 1.4, 0.088],
      [sx * 0.092, 1.452, 0.05],
      [sx * 0.088, 1.478, 0.002],
      [sx * 0.092, 1.452, -0.055],
      [xb + sx * 0.002, 1.4, -0.082],
      [xb, yBack, backZ(profile, xb, yBack, 0.004)],
    ];
    parts.push(
      assignWeights(
        makeRibbon(pts, 0.022, 0.006, deep, (x, y, z) => [x, (y - 1.25) * 0.9, z]),
        garmentTorsoWeight,
      ),
    );
  }
  // 胸前荡领褶（两道）
  {
    const fold1 = [-0.108, -0.055, 0, 0.055, 0.108].map((x, i) => {
      const y = [1.34, 1.316, 1.303, 1.316, 1.34][i];
      return [x, y, frontZ(profile, x, y, 0.008)];
    });
    parts.push(assignWeights(makeCurveTube(fold1, 0.012, hi, 26), garmentTorsoWeight));
    const fold2 = [-0.088, -0.04, 0, 0.04, 0.088].map((x, i) => {
      const y = [1.318, 1.297, 1.288, 1.297, 1.318][i];
      return [x, y, frontZ(profile, x, y, 0.011)];
    });
    parts.push(assignWeights(makeCurveTube(fold2, 0.008, mixColor(base, hi, 0.55), 22), garmentTorsoWeight));
  }

  return {
    id: 'dress',
    meshName: 'SilkSlipDress',
    parts,
    material: { roughness: 0.34, metalness: 0.08 },
    meta: {
      rings,
      segments,
      columns: shell.columns,
      closed: true,
      simStartRow: firstRowAtOrBelow(shell.rowY, simStartY),
      simStartY,
      hemY: 0.56,
      topY: 1.368,
      tubeVertexCount: rings * shell.columns,
    },
  };
}

/* ------------------------------ 针织开衫 ------------------------------ */

function buildCardigan() {
  const base = hex('#d9c3a0');
  const rib = hex('#cbb28d');
  const deep = hex('#b99f78');
  const wood = hex('#6d5238');

  const profile = [
    { y: 1.45, rx: 0.188, rz: 0.104, gap: 0.55 },
    { y: 1.43, rx: 0.195, rz: 0.112, gap: 0.5 },
    { y: 1.41, rx: 0.198, rz: 0.117, gap: 0.46 },
    { y: 1.35, rx: 0.19, rz: 0.13, cz: 0.006, gap: 0.38 },
    { y: 1.29, rx: 0.186, rz: 0.142, cz: 0.012, gap: 0.34 },
    { y: 1.21, rx: 0.168, rz: 0.128, cz: 0.006, gap: 0.31 },
    { y: 1.13, rx: 0.15, rz: 0.112, gap: 0.3 },
    { y: 1.06, rx: 0.16, rz: 0.122, gap: 0.32 },
    { y: 0.98, rx: 0.182, rz: 0.14, gap: 0.36 },
    { y: 0.87, rx: 0.202, rz: 0.152, gap: 0.42 },
  ];
  const rings = 32;
  const segments = 52;
  const simStartY = 0.93;
  const topY = (a) => 1.45 - 0.02 * Math.max(0, Math.cos(a)) ** 2 - 0.012 * Math.max(0, -Math.cos(a)) ** 2;
  const isBand = (t) => t < 0.055 || t > 0.945;
  const shell = makeShell({
    profile,
    rings,
    segments,
    closed: false,
    topY,
    hemY: 0.87,
    fold: (a, y, t) => 1 + (isBand(t) ? 0.026 : 0) + (y < 0.92 ? 0.012 : 0) + 0.004 * Math.sin(a * 38),
    color: ({ y, a, t }) => {
      // 粗针竖向罗纹
      const col = Math.round(t * segments) % 4;
      let c = col === 0 ? rib : col === 2 ? mixColor(base, rib, 0.35) : base;
      if (isBand(t)) c = t < 0.018 || t > 0.982 ? deep : rib; // 门襟罗纹
      if (y < 0.925) c = mixColor(deep, rib, 0.35 + 0.3 * Math.sin(a * 30)); // 下摆罗纹
      if (y > 1.43) c = mixColor(c, deep, 0.4); // 肩部受光弱
      return c;
    },
  });
  assignWeights(shell.geo, garmentTorsoWeight);
  const parts = [shell.geo];

  // 门襟罗纹带（模拟区以上部分用实体缎带，以下靠壳体边缘着色，随布料一起动）
  const bandEnd = Math.max(1, firstRowAtOrBelow(shell.rowY, simStartY) + 1);
  for (const edge of [shell.edges.left, shell.edges.right]) {
    const pts = pushOut(pickPoints(edge.slice(0, bandEnd), 2), 0.007);
    parts.push(assignWeights(makeRibbon(pts, 0.05, 0.012, rib, (x, y, z) => [x, 0, z]), garmentTorsoWeight));
  }
  // 后领罗纹
  {
    const top = shell.edges.top;
    const backPart = top.filter((_, i) => i / (top.length - 1) > 0.25 && i / (top.length - 1) < 0.75);
    parts.push(assignWeights(makeRibbon(pushOut(pickPoints(backPart, 2), 0.006), 0.044, 0.012, rib, (x, y, z) => [x, 0, z]), garmentTorsoWeight));
  }
  // 纽扣（钉在右门襟上）
  for (const by of [1.33, 1.25, 1.17, 1.09, 1.01]) {
    const bx = 0.044;
    parts.push(assignWeights(makeSphere([bx, by, frontZ(profile, bx, by, 0.014)], 0.0115, wood, 12), garmentTorsoWeight));
  }
  // 贴袋
  for (const sx of [-1, 1]) {
    const px = sx * 0.112;
    const py = 0.985;
    parts.push(
      assignWeights(
        makeBox([px, py, frontZ(profile, px, py, 0.008)], [0.082, 0.072, 0.012], [0, sx * 0.42, 0], rib),
        garmentTorsoWeight,
      ),
    );
    parts.push(
      assignWeights(
        makeBox([px, py + 0.032, frontZ(profile, px, py + 0.032, 0.011)], [0.084, 0.012, 0.014], [0, sx * 0.42, 0], deep),
        garmentTorsoWeight,
      ),
    );
  }
  // 宽松长袖 + 罗纹袖口
  parts.push(
    ...buildSleeves({
      radii: [0.058, 0.075, 0.077, 0.075, 0.073, 0.071, 0.069, 0.068, 0.067, 0.068],
      shoulderR: 0.078,
      shoulderOffset: 0.008,
      colorFn: (y, a, s) => {
        if (y < 0.9) return deep;
        const col = s % 4;
        return col === 0 ? rib : col === 2 ? mixColor(base, rib, 0.35) : base;
      },
      cuff: { radius: 0.0685, color: deep },
    }),
  );

  return {
    id: 'cardigan',
    meshName: 'CableCardigan',
    parts,
    material: { roughness: 0.96, metalness: 0.0 },
    meta: {
      rings,
      segments,
      columns: shell.columns,
      closed: false,
      simStartRow: firstRowAtOrBelow(shell.rowY, simStartY),
      simStartY,
      hemY: 0.87,
      topY: 1.45,
      tubeVertexCount: rings * shell.columns,
    },
  };
}

/* ------------------------------ 白衬衫 ------------------------------ */

function buildShirt() {
  const base = hex('#f3f0e8');
  const shadeC = hex('#e4dfd3');
  const deep = hex('#d5cec0');
  const pearl = hex('#e9e3d5');

  const profile = [
    { y: 1.478, rx: 0.136, rz: 0.084, gap: 0.44 },
    { y: 1.45, rx: 0.19, rz: 0.102, gap: 0.36 },
    { y: 1.43, rx: 0.19, rz: 0.108, gap: 0.34 },
    { y: 1.41, rx: 0.185, rz: 0.106, gap: 0.3 },
    { y: 1.375, rx: 0.174, rz: 0.112, gap: 0.08 },
    { y: 1.355, rx: 0.172, rz: 0.117, cz: 0.004, gap: -0.004 },
    { y: 1.34, rx: 0.17, rz: 0.12, cz: 0.006, gap: -0.026 },
    { y: 1.29, rx: 0.166, rz: 0.132, cz: 0.014, gap: -0.026 },
    { y: 1.21, rx: 0.147, rz: 0.115, cz: 0.008, gap: -0.026 },
    { y: 1.13, rx: 0.127, rz: 0.099, cz: 0.002, gap: -0.026 },
    { y: 1.06, rx: 0.143, rz: 0.111, gap: -0.026 },
    { y: 1.0, rx: 0.167, rz: 0.127, gap: -0.026 },
    { y: 0.92, rx: 0.179, rz: 0.135, gap: -0.026 },
    { y: 0.85, rx: 0.187, rz: 0.141, gap: -0.026 },
  ];
  const rings = 34;
  const segments = 52;
  const simStartY = 0.93;
  const topY = (a) => 1.478 - 0.048 * Math.max(0, Math.cos(a)) ** 2;
  const hemY = (a) => 0.85 + 0.024 * Math.abs(Math.sin(a));
  const shell = makeShell({
    profile,
    rings,
    segments,
    closed: false,
    topY,
    hemY,
    fold: (a, y, t, v) => 1 + 0.008 * v * v * Math.sin(a * 8 + 0.6) + (t < 0.04 || t > 0.96 ? 0.012 : 0),
    color: ({ y, a, t, v }) => {
      const front = Math.max(0, Math.cos(a));
      let c = mixColor(base, shadeC, 0.22 * (1 - front) * (1 - v * 0.5));
      if (t < 0.04 || t > 0.96) c = shadeC; // 前中门襟
      if (y < 0.9) c = mixColor(c, deep, smoothstep((0.9 - y) / 0.06) * 0.4);
      if (Math.abs(Math.sin(a * 24)) < 0.06) c = shade(c, 0.985); // 府绸细纹
      return c;
    },
  });
  assignWeights(shell.geo, garmentTorsoWeight);
  const parts = [shell.geo];

  // 翻领：后颈领座 + 左右两片从正中 V 领口向外翻下的尖领（经典衬衫领）
  {
    const top = shell.edges.top;
    const backPart = top.filter((_, i) => i / (top.length - 1) > 0.28 && i / (top.length - 1) < 0.72);
    parts.push(
      assignWeights(
        makeRibbon(pushOut(pickPoints(backPart, 2), 0.004), 0.03, 0.008, (x, y) => mixColor(base, shadeC, 0.28), (x, y, z) => [x, 0, z]),
        garmentTorsoWeight,
      ),
    );
    for (const sx of [-1, 1]) {
      const spec = [
        [sx * 0.008, 1.432],
        [sx * 0.046, 1.468],
        [sx * 0.082, 1.448],
        [sx * 0.104, 1.412],
      ];
      const pts = spec.map(([x, y]) => [x, y, frontZ(profile, x, y, 0.008)]);
      parts.push(
        assignWeights(
          makeRibbon(pts, [0.026, 0.044, 0.046, 0.018], 0.007, base, (x, y, z) => [x * 3, 0.25, 1]),
          garmentTorsoWeight,
        ),
      );
    }
  }
  // 门襟条（模拟区以上为实体，以下由壳体门襟着色延续）
  {
    const pts = [];
    for (let y = 1.36; y >= 0.945; y -= 0.045) pts.push([0, y, frontZ(profile, 0, y, 0.005)]);
    parts.push(assignWeights(makeRibbon(pts, 0.03, 0.007, shadeC, () => [0, 0, 1]), garmentTorsoWeight));
  }
  // 纽扣
  for (const by of [1.335, 1.255, 1.175, 1.095, 1.015, 0.945]) {
    parts.push(assignWeights(makeSphere([0, by, frontZ(profile, 0, by, 0.009)], 0.0075, pearl, 10), garmentTorsoWeight));
  }
  // 胸袋
  {
    const px = 0.086;
    const py = 1.282;
    parts.push(
      assignWeights(makeBox([px, py, frontZ(profile, px, py, 0.005)], [0.066, 0.07, 0.007], [0, 0.46, 0], base), garmentTorsoWeight),
    );
    parts.push(
      assignWeights(
        makeBox([px, py + 0.031, frontZ(profile, px, py + 0.031, 0.008)], [0.068, 0.009, 0.009], [0, 0.46, 0], shadeC),
        garmentTorsoWeight,
      ),
    );
  }
  // 合体长袖 + 袖克夫
  parts.push(
    ...buildSleeves({
      radii: [0.048, 0.062, 0.063, 0.06, 0.057, 0.054, 0.052, 0.05, 0.049, 0.05],
      shoulderR: 0.064,
      shoulderOffset: 0.0,
      colorFn: (y) => (y < 0.9 ? shadeC : base),
      cuff: { radius: 0.052, color: shadeC, button: pearl },
    }),
  );

  return {
    id: 'shirt',
    meshName: 'PoplinShirt',
    parts,
    material: { roughness: 0.72, metalness: 0.0 },
    meta: {
      rings,
      segments,
      columns: shell.columns,
      closed: false,
      simStartRow: firstRowAtOrBelow(shell.rowY, simStartY),
      simStartY,
      hemY: 0.85,
      topY: 1.478,
      tubeVertexCount: rings * shell.columns,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  合并 + 导出 GLB                                                     */
/* ------------------------------------------------------------------ */

function mergeParts(parts) {
  for (const geo of parts) {
    if (!geo.attributes.color) throw new Error('part missing color');
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.skinIndex) throw new Error('part missing skin weights');
  }
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('mergeGeometries failed');
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

async function exportGLB(assetName, meshName, parts, materialOptions) {
  const geometry = mergeParts(parts);
  const { bones, root } = buildSkeleton();
  const group = new THREE.Group();
  group.name = `${assetName}_Root`;
  group.add(root);
  group.updateMatrixWorld(true);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: materialOptions.roughness ?? 0.7,
    metalness: materialOptions.metalness ?? 0.02,
    side: assetName === 'model' ? THREE.FrontSide : THREE.DoubleSide,
  });
  material.name = `${meshName}_Mat`;

  const skeleton = new THREE.Skeleton(bones);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = meshName;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  group.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());

  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(group, { binary: true, onlyVisible: false });
  return { glb: Buffer.from(glb), geometry };
}

async function main() {
  fs.mkdirSync(path.dirname(MODEL_OUT), { recursive: true });
  fs.mkdirSync(GARMENT_DIR, { recursive: true });

  /* 模特 */
  const modelParts = buildModelParts();
  const model = await exportGLB('model', 'LinxiBody', modelParts, { roughness: 0.62, metalness: 0.0 });
  fs.writeFileSync(MODEL_OUT, model.glb);
  console.log(`model-linxi.glb  ${(model.glb.length / 1024).toFixed(1)} KB  verts=${model.geometry.attributes.position.count}`);

  /* 服装 */
  const builders = [buildTrench, buildDress, buildCardigan, buildShirt];
  const meta = {};
  for (const build of builders) {
    const def = build();
    const out = await exportGLB(def.id, def.meshName, def.parts, def.material);
    const file = path.join(GARMENT_DIR, `${def.id}.glb`);
    fs.writeFileSync(file, out.glb);
    const vertexCount = out.geometry.attributes.position.count;
    meta[def.id] = {
      meshName: def.meshName,
      rings: def.meta.rings,
      segments: def.meta.segments,
      columns: def.meta.columns,
      closed: def.meta.closed,
      simStartRow: def.meta.simStartRow,
      simStartY: def.meta.simStartY,
      hemY: def.meta.hemY,
      topY: def.meta.topY,
      tubeVertexCount: def.meta.tubeVertexCount,
      vertexCount,
    };
    console.log(
      `${def.id}.glb  ${(out.glb.length / 1024).toFixed(1)} KB  verts=${vertexCount} columns=${def.meta.columns} closed=${def.meta.closed} simStartRow=${def.meta.simStartRow}/${def.meta.rings}`,
    );
  }

  const ts = `/**
 * 由 tools/generate-assets.mjs 自动生成的 3D 服装网格元数据（请勿手改）。
 * 布料模拟器依赖这些拓扑信息定位衣片网格的顶点：顶点顺序 = row * columns + col（先躯干衣片、后装饰件）。
 */
export interface Garment3DMeta {
  meshName: string;
  rings: number;
  segments: number;
  /** 每行顶点数：闭口环绕 = segments，前中开口（门襟 / 开衫 / V 领）= segments + 1 */
  columns: number;
  /** 是否闭口环绕（false 表示前中开口，首尾两列不相连） */
  closed: boolean;
  /** 布料模拟从这一行（含）开始，之前的行为固定（肩部 / 胸口 / 腰带） */
  simStartRow: number;
  simStartY: number;
  hemY: number;
  topY: number;
  tubeVertexCount: number;
  vertexCount: number;
}

export const GARMENT_3D_META: Record<string, Garment3DMeta> = ${JSON.stringify(meta, null, 2)};
`;
  fs.writeFileSync(META_OUT, ts);
  console.log('meta ->', path.relative(ROOT, META_OUT));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
