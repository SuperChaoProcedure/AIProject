// 程序入口之外的「壳」：画布、背景、场景切换、主循环

import { Platform, Pointer, onFrame } from './platform';
import { Ctx, rr } from './render/gfx';
import { C } from './render/pal';
import type { Progress } from './core/progress';

export interface Scene {
  update(dt: number): void;
  render(ctx: Ctx): void;
  down(p: Pointer): void;
  move(p: Pointer): void;
  up(p: Pointer): void;
  key(k: string): void;
}

export class App {
  readonly W: number;
  readonly H: number;
  readonly safeTop: number;
  readonly safeBottom: number;
  readonly ctx: Ctx;
  private bg: any;
  private scene!: Scene;
  private last = -1;
  private enterAt = 0;
  private t = 0;

  constructor(
    readonly platform: Platform,
    readonly progress: Progress,
    readonly total: number,
  ) {
    const s = platform.screen;
    this.W = s.width;
    this.H = s.height;
    this.safeTop = s.safeTop;
    this.safeBottom = s.safeBottom;
    this.ctx = platform.canvas.getContext('2d');
    this.bg = this.makeBackground(s.dpr);
  }

  // 背景只画一次：暖色渐变加几团很淡的色块
  private makeBackground(dpr: number): any {
    const c = this.platform.createCanvas();
    c.width = Math.ceil(this.W * dpr);
    c.height = Math.ceil(this.H * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const grad = g.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, C.bgTop);
    grad.addColorStop(1, C.bgBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, this.W, this.H);
    const blobs: [number, number, number, string][] = [
      [this.W * 0.08, this.H * 0.16, this.W * 0.42, C.blobA],
      [this.W * 0.95, this.H * 0.42, this.W * 0.4, C.blobB],
      [this.W * 0.2, this.H * 0.9, this.W * 0.45, C.blobC],
    ];
    for (const [x, y, r, color] of blobs) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.globalAlpha = 0.55;
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    return c;
  }

  go(scene: Scene): void {
    this.scene = scene;
    this.enterAt = this.t;
  }

  start(): void {
    this.platform.onPointer((type, p) => this.scene[type](p));
    this.platform.onKey((k) => this.scene.key(k));
    onFrame((now) => {
      const dt = this.last < 0 ? 0 : Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.scene.update(dt);
      this.render();
    });
  }

  private render(): void {
    const { ctx } = this;
    ctx.setTransform(this.platform.screen.dpr, 0, 0, this.platform.screen.dpr, 0, 0);
    ctx.drawImage(this.bg, 0, 0, this.W, this.H);
    this.scene.render(ctx);
    // 刚进入场景时淡淡地亮一下
    const k = (this.t - this.enterAt) / 0.22;
    if (k < 1) {
      ctx.fillStyle = `rgba(255,240,245,${(1 - k) * 0.6})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }
}

// 顶部通用的圆角小标签
export function chip(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
