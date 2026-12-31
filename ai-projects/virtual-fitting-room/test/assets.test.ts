import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GARMENT_3D_META } from '../src/data/garment3d.generated';
import { GARMENTS } from '../src/data/garments';
import { DEFAULT_MODEL } from '../src/data/models';

const ROOT = path.resolve(__dirname, '..');

async function loadGlbFile(relPath: string) {
  const buf = fs.readFileSync(path.join(ROOT, 'public', relPath));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new GLTFLoader();
  return loader.parseAsync(ab, '');
}

function findSkinnedMesh(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let found: THREE.SkinnedMesh | null = null;
  root.traverse((obj) => {
    if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) found = obj as THREE.SkinnedMesh;
  });
  return found;
}

describe('3D 资产（GLB）', () => {
  it('默认模特 GLB 含真实 SkinnedMesh + 20 根骨骼 + 蒙皮权重 + 顶点色', async () => {
    expect(DEFAULT_MODEL.modelUrl).toMatch(/assets\/models\/model-linxi\.glb$/);
    const gltf = await loadGlbFile('assets/models/model-linxi.glb');
    const mesh = findSkinnedMesh(gltf.scene);
    expect(mesh).toBeTruthy();
    if (!mesh) return;
    const boneNames = mesh.skeleton.bones.map((b) => b.name);
    expect(mesh.skeleton.bones.length).toBe(20);
    for (const required of ['Root', 'Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftUpperArm', 'RightUpperArm', 'LeftThigh', 'RightThigh']) {
      expect(boneNames).toContain(required);
    }
    expect(mesh.skeleton.boneInverses.length).toBe(mesh.skeleton.bones.length);
    const geo = mesh.geometry;
    expect(geo.attributes.position.count).toBeGreaterThan(5000);
    expect(geo.attributes.skinIndex).toBeTruthy();
    expect(geo.attributes.skinWeight).toBeTruthy();
    expect(geo.attributes.color).toBeTruthy();
    expect(geo.attributes.normal).toBeTruthy();
    // 权重归一化检查
    const sw = geo.attributes.skinWeight as THREE.BufferAttribute;
    for (let i = 0; i < Math.min(sw.count, 400); i += 1) {
      const sum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
      expect(sum).toBeCloseTo(1, 2);
    }
    // 模特尺寸大致在 1.8m 高
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    expect(box.max.y - box.min.y).toBeGreaterThan(1.6);
    expect(box.max.y - box.min.y).toBeLessThan(2.0);
    expect(mesh.material).toBeTruthy();
  });

  it('四件 3D 服装都是独立 GLB：带蒙皮权重、顶点色、与模特同名骨骼，且顶点顺序/拓扑元数据一致', async () => {
    const modelGltf = await loadGlbFile('assets/models/model-linxi.glb');
    const modelMesh = findSkinnedMesh(modelGltf.scene)!;
    const modelBones = new Set(modelMesh.skeleton.bones.map((b) => b.name));

    expect(GARMENTS.length).toBeGreaterThanOrEqual(3);
    for (const garment of GARMENTS) {
      const rel = garment.garmentMeshUrl.replace(/^\/+/, '').replace(/^assets\//, 'assets/');
      const file = path.join(ROOT, 'public', rel);
      expect(fs.existsSync(file)).toBe(true);
      const gltf = await loadGlbFile(rel);
      const mesh = findSkinnedMesh(gltf.scene);
      expect(mesh, garment.id).toBeTruthy();
      if (!mesh) continue;
      const meta = GARMENT_3D_META[garment.id];
      expect(meta, garment.id).toBeTruthy();
      expect(mesh.geometry.attributes.position.count).toBe(meta.vertexCount);
      expect(meta.columns).toBe(meta.closed ? meta.segments : meta.segments + 1);
      expect(meta.tubeVertexCount).toBe(meta.rings * meta.columns);
      expect(meta.simStartRow).toBeGreaterThan(0);
      expect(meta.simStartRow).toBeLessThan(meta.rings);
      expect(garment.clothConfig.rings).toBe(meta.rings);
      expect(garment.clothConfig.segments).toBe(meta.segments);
      expect(garment.clothConfig.columns).toBe(meta.columns);
      expect(garment.clothConfig.closed).toBe(meta.closed);
      expect(garment.clothConfig.simStartRow).toBe(meta.simStartRow);
      expect(mesh.geometry.attributes.skinIndex).toBeTruthy();
      expect(mesh.geometry.attributes.skinWeight).toBeTruthy();
      expect(mesh.geometry.attributes.color).toBeTruthy();
      expect(mesh.material).toBeTruthy();
      // 服装的骨骼都能在模特骨架里找到同名骨骼（运行时按名字重绑定）
      const garmentBones = mesh.skeleton.bones.map((b) => b.name);
      expect(garmentBones.length).toBe(modelBones.size);
      for (const name of garmentBones) expect(modelBones.has(name), `${garment.id}:${name}`).toBe(true);
      // 顶点顺序：前 simStartRow 行管状网格应当关于 x=0 左右对称（说明管状网格排在几何体最前面）
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      let minX = Infinity;
      let maxX = -Infinity;
      for (let s = 0; s < meta.columns; s += 1) {
        const x = pos.getX(s);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
      }
      // 首行（领口 / 肩线）关于 x=0 左右对称；开口衣片首尾两列分别在左右两侧、中间是前中开口
      expect(Math.abs(minX + maxX)).toBeLessThan(0.02);
      if (!meta.closed) {
        const firstX = pos.getX(0);
        const lastX = pos.getX(meta.columns - 1);
        const frontZ = pos.getZ(0);
        expect(Math.sign(firstX)).toBe(-Math.sign(lastX));
        expect(Math.abs(firstX - lastX)).toBeGreaterThan(0.01);
        // 首尾两列在身体前方（+Z），说明开口位于前中
        expect(frontZ).toBeGreaterThan(0);
        // 闭口衣片没有开口：首列与末列在角度上相邻，间距很小
      } else {
        const firstX = pos.getX(0);
        const lastX = pos.getX(meta.columns - 1);
        expect(Math.abs(firstX - lastX)).toBeLessThan(0.05);
      }
      // 每件服装的权重和归一
      const sw = mesh.geometry.attributes.skinWeight as THREE.BufferAttribute;
      for (let i = 0; i < Math.min(sw.count, 200); i += 1) {
        const sum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
        expect(sum).toBeCloseTo(1, 2);
      }
    }
  });

  it('服装元数据覆盖四件服装，且 GLB 体积合理（本地加载快）', () => {
    expect(Object.keys(GARMENT_3D_META).sort()).toEqual(['cardigan', 'dress', 'shirt', 'trench']);
    for (const garment of GARMENTS) {
      const rel = garment.garmentMeshUrl.replace(/^\/+/, '');
      const stat = fs.statSync(path.join(ROOT, 'public', rel));
      expect(stat.size).toBeGreaterThan(20 * 1024);
      expect(stat.size).toBeLessThan(2 * 1024 * 1024);
    }
  });
});
