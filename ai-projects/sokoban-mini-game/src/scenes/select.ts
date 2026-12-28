// 选关页：30 个关卡格子，过了的显示星星，没解锁的带锁

import { App, Scene, chip } from '../app';
import { Pointer } from '../platform';
import { Ctx, rr, text } from '../render/gfx';
import { C } from '../render/pal';
import { Button, drawLock, drawStar } from '../render/ui';
import { PlayScene } from './play';

const COLS = 5;

export class SelectScene implements Scene {
  private readonly tiles: Button[] = [];
  private readonly active = new Map<number, Button>();

  constructor(private app: App) {
    const tile = 58;
    const gap = 13;
    const gridW = COLS * tile + (COLS - 1) * gap;
    const x0 = (app.W - gridW) / 2;
    const rows = Math.ceil(app.total / COLS);
    const gridH = rows * tile + (rows - 1) * gap;
    const y0 = Math.max(app.safeTop + 150, (app.H - gridH) / 2 + 46);
    for (let i = 0; i < app.total; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      this.tiles.push(new Button(x0 + col * (tile + gap), y0 + row * (tile + gap), tile, tile, () => this.open(i), 16));
    }
  }

  private open(i: number): void {
    if (i < this.app.progress.unlocked) this.app.go(new PlayScene(this.app, i));
  }

  update(): void {}

  render(ctx: Ctx): void {
    const { app } = this;
    const top = app.safeTop;
    text(ctx, '推箱子', app.W / 2, top + 58, 34, C.ink, 700);
    text(ctx, '把每个箱子都推到发光的格子上', app.W / 2, top + 92, 14, C.inkSoft);

    let stars = 0;
    for (const b of Object.values(app.progress.best)) stars += b.stars;
    const label = `${stars} / ${app.total * 3}`;
    ctx.font = 'bold 15px sans-serif';
    const pw = ctx.measureText(label).width + 52;
    const px = (app.W - pw) / 2;
    chip(ctx, px, top + 112, pw, 30, 'rgba(255,255,255,0.75)');
    drawStar(ctx, px + 20, top + 127, 8.5, C.gold);
    text(ctx, label, px + 36, top + 127.5, 15, C.ink, 700, 'left');

    this.tiles.forEach((b, i) => {
      const done = app.progress.best[i];
      const open = i < app.progress.unlocked;
      const k = b.pressed ? 0.92 : 1;
      ctx.save();
      ctx.translate(b.cx, b.cy);
      ctx.scale(k, k);
      ctx.translate(-b.cx, -b.cy);
      ctx.shadowColor = C.shadow;
      ctx.shadowBlur = b.pressed ? 0 : 8;
      ctx.shadowOffsetY = 3;
      rr(ctx, b.x, b.y, b.w, b.h, b.r);
      ctx.fillStyle = done ? C.accent : open ? C.card : '#F0DCE5';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      if (!done && open) {
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();

      if (!open) drawLock(ctx, b.cx, b.cy, 18, C.inkFaint);
      else if (done) {
        text(ctx, String(i + 1), b.cx, b.cy - 5, 20, '#FFFFFF', 700);
        for (let s = 0; s < 3; s++) drawStar(ctx, b.cx + (s - 1) * 13, b.cy + 16, 5, s < done.stars ? '#FFFFFF' : 'rgba(255,255,255,0.35)');
      } else text(ctx, String(i + 1), b.cx, b.cy + 1, 20, C.ink, 700);
    });
  }

  down(p: Pointer): void {
    for (const b of this.tiles) {
      if (!b.hit(p.x, p.y)) continue;
      b.pressed = true;
      this.active.set(p.id, b);
    }
  }
  move(): void {}
  up(p: Pointer): void {
    const b = this.active.get(p.id);
    if (!b) return;
    b.pressed = false;
    this.active.delete(p.id);
    if (b.hit(p.x, p.y)) b.onTap();
  }
  key(): void {}
}
