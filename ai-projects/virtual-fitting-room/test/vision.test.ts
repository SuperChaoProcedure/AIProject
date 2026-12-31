import { describe, expect, it } from 'vitest';
import { detectForegroundBox, FALLBACK_BODY_BOX, type PixelSource } from '../src/lib/vision';

/** 造一张合成图：浅色背景 + 中间的人形矩形 + 可选的底部整行地面。 */
function makeImage(opts: { width: number; height: number; box?: { x0: number; y0: number; x1: number; y1: number }; floor?: number }): PixelSource {
  const { width, height, box, floor = 0 } = opts;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      let r = 232;
      let g = 226;
      let b = 214;
      if (y >= height - floor) {
        r = 90;
        g = 86;
        b = 80;
      } else if (box && x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1) {
        r = 60;
        g = 70;
        b = 95;
      }
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

describe('vision.detectForegroundBox', () => {
  it('能定位到画面中间的人体区域', () => {
    const src = makeImage({ width: 100, height: 200, box: { x0: 35, y0: 20, x1: 65, y1: 190 } });
    const result = detectForegroundBox(src);
    expect(result.method).toBe('foreground-analysis');
    expect(result.box.x).toBeCloseTo(0.34, 1);
    expect(result.box.y).toBeCloseTo(0.09, 1);
    expect(result.box.w).toBeCloseTo(0.33, 1);
    expect(result.box.h).toBeCloseTo(0.87, 1);
    expect(result.confidence).toBeGreaterThan(0.6);
    expect(result.coverage).toBeGreaterThan(0.8);
  });

  it('底部整行的地面不会把人体框撑满整个画面宽度', () => {
    const src = makeImage({ width: 120, height: 240, box: { x0: 45, y0: 24, x1: 75, y1: 228 }, floor: 14 });
    const result = detectForegroundBox(src);
    expect(result.method).toBe('foreground-analysis');
    expect(result.box.w).toBeLessThan(0.4);
    expect(result.box.x).toBeGreaterThan(0.3);
  });

  it('纯色图找不到人：退回默认全身框并降低置信度', () => {
    const src = makeImage({ width: 80, height: 120 });
    const result = detectForegroundBox(src);
    expect(result.method).toBe('fallback');
    expect(result.box).toEqual(FALLBACK_BODY_BOX);
    expect(result.confidence).toBeLessThan(0.5);
  });

  it('空数据不会抛错', () => {
    const result = detectForegroundBox({ data: [], width: 0, height: 0 });
    expect(result.method).toBe('fallback');
  });
});
