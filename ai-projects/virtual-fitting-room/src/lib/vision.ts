import type { NormalizedBox } from '../types';
import { clamp } from './geometry';

/**
 * 轻量「人物检测」：不依赖任何模型，纯像素分析。
 * 1) 逐行取左右边缘条带的中位色作为该行背景，并沿水平方向线性插值成背景模型
 *    （这样能容忍墙面渐变、地板与墙面交界等常见手机照片背景）；
 * 2) 与背景差异超过阈值的像素记为前景；
 * 3) 按行统计前景覆盖率：覆盖率在 [0.05, 0.86] 之间的行视为「人物行」
 *    （整行几乎都是前景的通常是地面阴影，会被排除）；
 * 4) 取最长的连续人物行区间，再在其中按列统计得到人体横向范围。
 * 找不到合理区间时退回默认全身框，并降低置信度。
 */

export interface PixelSource {
  data: Uint8ClampedArray | number[];
  width: number;
  height: number;
}

export interface ForegroundAnalysis {
  box: NormalizedBox;
  coverage: number;
  confidence: number;
  method: 'foreground-analysis' | 'fallback';
}

export const FALLBACK_BODY_BOX: NormalizedBox = { x: 0.24, y: 0.07, w: 0.52, h: 0.88 };

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

/** 逐行背景色：取每行最左 / 最右 band 个像素的中位色。 */
export function rowBackgroundColors(src: PixelSource, band = 2): { left: Float32Array; right: Float32Array } {
  const { data, width, height } = src;
  const b = Math.max(1, Math.min(band, Math.floor(width / 2)));
  const left = new Float32Array(height * 3);
  const right = new Float32Array(height * 3);
  for (let y = 0; y < height; y += 1) {
    const lr: number[] = [];
    const lg: number[] = [];
    const lb: number[] = [];
    const rr: number[] = [];
    const rg: number[] = [];
    const rb: number[] = [];
    for (let k = 0; k < b; k += 1) {
      const li = (y * width + k) * 4;
      lr.push(data[li]);
      lg.push(data[li + 1]);
      lb.push(data[li + 2]);
      const ri = (y * width + (width - 1 - k)) * 4;
      rr.push(data[ri]);
      rg.push(data[ri + 1]);
      rb.push(data[ri + 2]);
    }
    left[y * 3] = median(lr);
    left[y * 3 + 1] = median(lg);
    left[y * 3 + 2] = median(lb);
    right[y * 3] = median(rr);
    right[y * 3 + 1] = median(rg);
    right[y * 3 + 2] = median(rb);
  }
  return { left, right };
}

export function detectForegroundBox(src: PixelSource, options: { tolerance?: number } = {}): ForegroundAnalysis {
  const tolerance = options.tolerance ?? 52;
  const { data, width, height } = src;
  if (!width || !height || data.length < width * height * 4) {
    return { box: { ...FALLBACK_BODY_BOX }, coverage: 0, confidence: 0.3, method: 'fallback' };
  }
  const { left, right } = rowBackgroundColors(src);

  // 前景掩码 + 每行覆盖率
  const mask = new Uint8Array(width * height);
  const rowCoverage: number[] = new Array(height).fill(0);
  for (let y = 0; y < height; y += 1) {
    const lr = left[y * 3];
    const lg = left[y * 3 + 1];
    const lb = left[y * 3 + 2];
    const dr = right[y * 3] - lr;
    const dg = right[y * 3 + 1] - lg;
    const db = right[y * 3 + 2] - lb;
    let count = 0;
    for (let x = 0; x < width; x += 1) {
      const t = width > 1 ? x / (width - 1) : 0;
      const i = (y * width + x) * 4;
      const dist = Math.max(
        Math.abs(data[i] - (lr + dr * t)),
        Math.abs(data[i + 1] - (lg + dg * t)),
        Math.abs(data[i + 2] - (lb + db * t)),
      );
      if (dist > tolerance) {
        mask[y * width + x] = 1;
        count += 1;
      }
    }
    rowCoverage[y] = count / width;
  }

  // 人物行：覆盖率不能太低（背景），也不能接近 1（地面/墙面阴影）
  const isPersonRow = rowCoverage.map((c) => c >= 0.05 && c <= 0.86);
  let bestStart = -1;
  let bestEnd = -1;
  let curStart = -1;
  let gap = 0;
  const maxGap = Math.max(2, Math.round(height * 0.02));
  for (let y = 0; y < height; y += 1) {
    if (isPersonRow[y]) {
      if (curStart < 0) curStart = y;
      gap = 0;
      if (y - curStart > bestEnd - bestStart) {
        bestStart = curStart;
        bestEnd = y;
      }
    } else if (curStart >= 0) {
      gap += 1;
      if (gap > maxGap) {
        curStart = -1;
        gap = 0;
      }
    }
  }

  const minRows = Math.round(height * 0.22);
  if (bestStart < 0 || bestEnd - bestStart < minRows) {
    return { box: { ...FALLBACK_BODY_BOX }, coverage: 0, confidence: 0.42, method: 'fallback' };
  }

  // 在人物行内按列统计
  const rows = bestEnd - bestStart + 1;
  const colCount = new Array(width).fill(0);
  let fg = 0;
  for (let y = bestStart; y <= bestEnd; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]) {
        colCount[x] += 1;
        fg += 1;
      }
    }
  }
  const minCol = Math.max(1, Math.round(rows * 0.03));
  let cx0 = 0;
  while (cx0 < width && colCount[cx0] < minCol) cx0 += 1;
  let cx1 = width - 1;
  while (cx1 > cx0 && colCount[cx1] < minCol) cx1 -= 1;
  if (cx1 <= cx0) {
    return { box: { ...FALLBACK_BODY_BOX }, coverage: 0, confidence: 0.42, method: 'fallback' };
  }

  const padX = 0.01;
  const rawX = cx0 / width - padX;
  const rawY = bestStart / height - 0.008;
  const rawW = (cx1 - cx0 + 1) / width + padX * 2;
  const rawH = rows / height + 0.016;

  const x = clamp(rawX, 0, 0.6);
  const y = clamp(rawY, 0, 0.6);
  const w = clamp(rawW, 0.12, 1 - x);
  const h = clamp(rawH, 0.25, 1 - y);

  const boxArea = w * h;
  const coverage = clamp(fg / Math.max(1, (cx1 - cx0 + 1) * rows), 0, 1);
  const sizeScore = 1 - Math.min(1, Math.abs(boxArea - 0.42) / 0.55);
  const confidence = clamp(0.55 + 0.25 * sizeScore + 0.2 * coverage, 0.5, 0.98);

  return {
    box: { x, y, w, h },
    coverage: Number(coverage.toFixed(3)),
    confidence: Number(confidence.toFixed(2)),
    method: 'foreground-analysis',
  };
}
