import { describe, expect, it } from 'vitest';
import { computePersonStageLayout, MODEL_HEIGHT } from '../src/three/layout';

describe('真人照片 3D 立牌布局', () => {
  it('照片立牌高度与 3D 模特一致，宽度按图片宽高比', () => {
    const layout = computePersonStageLayout(0.75, { x: 0.3, y: 0.05, w: 0.4, h: 0.9 });
    expect(layout.plane.height).toBe(MODEL_HEIGHT);
    expect(layout.plane.width).toBeCloseTo(MODEL_HEIGHT * 0.75, 5);
    expect(layout.plane.centerY).toBeCloseTo(MODEL_HEIGHT / 2, 5);
  });

  it('人体框居中时服装居中；人体偏左时服装跟着左移', () => {
    const centered = computePersonStageLayout(0.75, { x: 0.3, y: 0.05, w: 0.4, h: 0.9 });
    expect(centered.garment.position[0]).toBeCloseTo(0, 5);
    const shifted = computePersonStageLayout(0.75, { x: 0.1, y: 0.05, w: 0.4, h: 0.9 });
    expect(shifted.garment.position[0]).toBeLessThan(0);
    expect(shifted.garment.position[0]).toBeCloseTo(-centered.plane.width * 0.2, 5);
  });

  it('服装按人体框高度缩放，脚底对齐人体框底边，且位于照片前方', () => {
    const box = { x: 0.3, y: 0.1, w: 0.4, h: 0.8 };
    const layout = computePersonStageLayout(0.6, box);
    expect(layout.body.bottomY).toBeCloseTo((1 - (box.y + box.h)) * MODEL_HEIGHT, 5);
    expect(layout.garment.position[1]).toBeCloseTo(layout.body.bottomY, 5);
    expect(layout.garment.position[2]).toBeGreaterThan(0);
    expect(layout.garment.scale).toBeCloseTo((box.h * MODEL_HEIGHT / 1.78) * 1.04, 5);
  });

  it('极端宽高比会被兜底，不会生成负尺寸', () => {
    const layout = computePersonStageLayout(0.05, { x: 0.4, y: 0.2, w: 0.2, h: 0.6 });
    expect(layout.plane.width).toBeGreaterThan(0.3);
    expect(layout.body.width).toBeGreaterThan(0);
    expect(layout.garment.scale).toBeGreaterThan(0);
  });
});
