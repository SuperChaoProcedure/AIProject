// 画布上的基础工具：圆角矩形、缓动、文字

export type Ctx = CanvasRenderingContext2D;

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

export function font(weight: number, size: number): string {
  return `${weight >= 600 ? 'bold' : 'normal'} ${size}px ${FONT}`;
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - k, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + k);
  ctx.lineTo(x + w, y + h - k);
  ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - k);
  ctx.lineTo(x, y + k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.closePath();
}

export function text(ctx: Ctx, str: string, x: number, y: number, size: number, color: string, weight = 400, align: CanvasTextAlign = 'center'): void {
  ctx.font = font(weight, size);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export function easeOut(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

// 带一点回弹的弹出
export function backOut(t: number): number {
  const u = clamp01(t) - 1;
  const c = 1.9;
  return 1 + (c + 1) * u * u * u + c * u * u;
}
