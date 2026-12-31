import { describe, expect, it } from 'vitest';
import { GARMENTS, getGarment } from '../src/data/garments';
import { DEFAULT_MODEL } from '../src/data/models';
import {
  computeWornSlot,
  mapImageToStage,
  pointInRect,
  stageAspectForImage,
  type Placement,
} from '../src/lib/geometry';

const placement: Placement = {
  position: { x: 0.5, y: 0.5 },
  scale: { x: 1, y: 0.5 },
  rotation: 0,
};

describe('geometry（mock 2D 合成与 UI 映射）', () => {
  it('图片与舞台同宽高比时映射是恒等变换', () => {
    const m = mapImageToStage(0.6, 0.6);
    expect(m.kx).toBe(1);
    expect(m.ky).toBe(1);
    expect(m.ox).toBe(0);
    expect(m.oy).toBe(0);
  });

  it('图片比舞台宽：按高度铺满，左右裁切', () => {
    const m = mapImageToStage(1, 0.5);
    expect(m.kx).toBe(2);
    expect(m.ky).toBe(1);
    expect(m.ox).toBe(-0.5);
    expect(m.oy).toBe(0);
    expect(m.ox + 0.5 * m.kx).toBeCloseTo(0.5);
  });

  it('图片比舞台窄：按宽度铺满，上下裁切', () => {
    const m = mapImageToStage(0.5, 1);
    expect(m.kx).toBe(1);
    expect(m.ky).toBe(2);
    expect(m.ox).toBe(0);
    expect(m.oy).toBe(-0.5);
    expect(m.oy + 0.5 * m.ky).toBeCloseTo(0.5);
  });

  it('computeWornSlot 按人体框与穿着参数计算槽位', () => {
    const box = { x: 0.3, y: 0.1, w: 0.4, h: 0.8 };
    const slot = computeWornSlot(box, placement, 0.6, 0.6);
    expect(slot.cx).toBeCloseTo(0.5);
    expect(slot.cy).toBeCloseTo(0.5);
    expect(slot.w).toBeCloseTo(0.4);
    expect(slot.h).toBeCloseTo(0.4);
    expect(slot.rotation).toBe(0);
  });

  it('同一套参数套到不同人体框上会跟着缩放、移动', () => {
    const a = computeWornSlot({ x: 0.3, y: 0.05, w: 0.385, h: 0.94 }, placement, 0.57, 0.57);
    const b = computeWornSlot({ x: 0.2, y: 0.2, w: 0.3, h: 0.7 }, placement, 0.57, 0.57);
    expect(b.w).toBeLessThan(a.w);
    expect(b.cx).toBeLessThan(a.cx);
    expect(b.cy).toBeGreaterThan(a.cy);
  });

  it('stageAspectForImage 把极端比例夹在区间内', () => {
    expect(stageAspectForImage(0.3)).toBe(0.56);
    expect(stageAspectForImage(3)).toBe(0.82);
    expect(stageAspectForImage(0.7)).toBe(0.7);
  });

  it('默认模特与四件衣服的 2D 合成槽位都落在画面范围内', () => {
    expect(GARMENTS.length).toBeGreaterThanOrEqual(3);
    for (const garment of GARMENTS) {
      const slot = computeWornSlot(DEFAULT_MODEL.bodyBox, garment.poster, DEFAULT_MODEL.aspect, DEFAULT_MODEL.aspect);
      expect(slot.w).toBeGreaterThan(0.2);
      expect(slot.w).toBeLessThan(0.7);
      expect(slot.h).toBeGreaterThan(0.2);
      expect(slot.h).toBeLessThan(0.7);
      expect(slot.cx - slot.w / 2).toBeGreaterThanOrEqual(0);
      expect(slot.cx + slot.w / 2).toBeLessThanOrEqual(1);
      expect(slot.cy - slot.h / 2).toBeGreaterThanOrEqual(0);
      expect(slot.cy + slot.h / 2).toBeLessThanOrEqual(1);
      expect(getGarment(garment.id)).toBe(garment);
    }
    expect(getGarment('nope')).toBeNull();
  });

  it('每件衣服都带有 3D 资产、骨骼绑定与布料配置', () => {
    for (const garment of GARMENTS) {
      expect(garment.modelUrl).toMatch(/\.glb$/);
      expect(garment.garmentMeshUrl).toMatch(/\.glb$/);
      expect(garment.skeletonBinding.skeletonUrl).toBe(DEFAULT_MODEL.skeletonUrl);
      expect(garment.skeletonBinding.bones.length).toBeGreaterThan(0);
      expect(garment.clothConfig.type).toBe('verlet-tube');
      expect(garment.clothConfig.rings).toBeGreaterThan(0);
      expect(garment.clothConfig.segments).toBeGreaterThan(0);
      expect(garment.clothConfig.columns).toBe(garment.clothConfig.closed ? garment.clothConfig.segments : garment.clothConfig.segments + 1);
      expect(garment.clothConfig.simStartRow).toBeGreaterThan(0);
      expect(garment.clothConfig.simStartRow).toBeLessThan(garment.clothConfig.rings);
      expect(garment.clothConfig.maxOffset).toBeGreaterThan(0);
      expect(garment.clothConfig.collision.length).toBeGreaterThan(0);
    }
  });

  it('pointInRect 支持外扩边距', () => {
    const rect = { left: 100, top: 100, width: 200, height: 300 };
    expect(pointInRect(150, 150, rect)).toBe(true);
    expect(pointInRect(90, 150, rect)).toBe(false);
    expect(pointInRect(90, 150, rect, 30)).toBe(true);
    expect(pointInRect(450, 150, rect, 30)).toBe(false);
  });
});
