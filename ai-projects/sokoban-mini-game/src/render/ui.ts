// 按钮、图标这些界面零件

import { Dir } from '../core/level';
import { Ctx, rr, text } from './gfx';
import { C } from './pal';

export class Button {
  pressed = false;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
    public onTap: () => void,
    public r = 14,
  ) {}

  get cx(): number {
    return this.x + this.w / 2;
  }
  get cy(): number {
    return this.y + this.h / 2;
  }

  hit(px: number, py: number): boolean {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
  }
}

// 按下时整体缩小一点，手感上像真的按了下去
function pressedScale(ctx: Ctx, b: Button, draw: () => void): void {
  ctx.save();
  if (b.pressed) {
    const k = 0.93;
    ctx.translate(b.cx, b.cy);
    ctx.scale(k, k);
    ctx.translate(-b.cx, -b.cy);
  }
  draw();
  ctx.restore();
}

function cardFill(ctx: Ctx, b: Button, fill: string, shadow = true): void {
  ctx.shadowColor = C.shadow;
  ctx.shadowBlur = shadow && !b.pressed ? 10 : 0;
  ctx.shadowOffsetY = shadow && !b.pressed ? 3 : 0;
  rr(ctx, b.x, b.y, b.w, b.h, b.r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

export function drawIconButton(ctx: Ctx, b: Button, icon: 'back' | 'undo' | 'restart'): void {
  pressedScale(ctx, b, () => {
    cardFill(ctx, b, b.pressed ? C.accentSoft : C.card);
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.cardEdge;
    ctx.stroke();
    const k = b.w * 0.16;
    const { cx, cy } = b;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (icon === 'back') {
      ctx.moveTo(cx + k * 0.35, cy - k);
      ctx.lineTo(cx - k * 0.65, cy);
      ctx.lineTo(cx + k * 0.35, cy + k);
    } else if (icon === 'undo') {
      // 左端带箭头的四分之三圆弧
      ctx.arc(cx, cy + k * 0.15, k, Math.PI * 1.12, Math.PI * 1.9);
      ctx.moveTo(cx - k * 0.93, cy - k * 0.5);
      ctx.lineTo(cx - k * 0.93, cy - k * 0.85 + k * 0.15);
      ctx.lineTo(cx - k * 0.93 + k * 0.5, cy - k * 0.85 + k * 0.15);
    } else {
      ctx.arc(cx, cy + k * 0.15, k, Math.PI * 1.1, Math.PI * 1.88);
      ctx.moveTo(cx + k * 0.95, cy - k * 0.5);
      ctx.lineTo(cx + k * 0.95, cy - k * 0.85 + k * 0.15);
      ctx.lineTo(cx + k * 0.95 - k * 0.5, cy - k * 0.85 + k * 0.15);
    }
    ctx.stroke();
  });
}

export function drawPadButton(ctx: Ctx, b: Button, dir: Dir): void {
  pressedScale(ctx, b, () => {
    cardFill(ctx, b, b.pressed ? C.accent : C.card);
    ctx.lineWidth = 1;
    ctx.strokeStyle = b.pressed ? C.accent : C.cardEdge;
    ctx.stroke();
    drawChevron(ctx, b.cx, b.cy, dir, b.w * 0.2, b.pressed ? '#FFFFFF' : C.ink);
  });
}

export function drawChevron(ctx: Ctx, cx: number, cy: number, dir: Dir, k: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.PI / 2) * [0, 2, 3, 1][dir]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-k, k * 0.45);
  ctx.lineTo(0, -k * 0.45);
  ctx.lineTo(k, k * 0.45);
  ctx.stroke();
  ctx.restore();
}

export function drawLabelButton(ctx: Ctx, b: Button, label: string, primary: boolean): void {
  pressedScale(ctx, b, () => {
    cardFill(ctx, b, primary ? (b.pressed ? C.accentDark : C.accent) : b.pressed ? C.accentSoft : C.card);
    ctx.lineWidth = 1;
    ctx.strokeStyle = primary ? C.accentDark : C.cardEdge;
    ctx.stroke();
    text(ctx, label, b.cx, b.cy + 0.5, 17, primary ? '#FFFFFF' : C.ink, 700);
  });
}

export function drawStar(ctx: Ctx, cx: number, cy: number, r: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawLock(ctx: Ctx, cx: number, cy: number, k: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy - k * 0.25, k * 0.42, Math.PI, 0);
  ctx.lineTo(cx + k * 0.42, cy + k * 0.05);
  ctx.moveTo(cx - k * 0.42, cy - k * 0.25);
  ctx.lineTo(cx - k * 0.42, cy + k * 0.05);
  ctx.stroke();
  rr(ctx, cx - k * 0.6, cy + k * 0.05, k * 1.2, k * 0.72, k * 0.16);
  ctx.fillStyle = color;
  ctx.fill();
}
