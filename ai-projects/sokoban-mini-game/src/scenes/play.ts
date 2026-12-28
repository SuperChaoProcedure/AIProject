// 游戏页：棋盘、顶栏、方向键、通关弹窗

import levelMeta from '../data/level-meta.json';
import rawLevels from '../data/levels.json';
import { App, Scene, chip } from '../app';
import { Board, MoveRecord } from '../core/board';
import { Dir, DX, DY, Level, OPPOSITE, RawLevel, parseLevel } from '../core/level';
import { BestRecord, saveProgress, starsFor } from '../core/progress';
import { Pointer } from '../platform';
import { Ctx, backOut, clamp01, easeOut, lerp, rr, text } from '../render/gfx';
import { C } from '../render/pal';
import { drawPlayer } from '../render/player';
import { Sprites } from '../render/sprites';
import { Button, drawIconButton, drawLabelButton, drawPadButton, drawStar } from '../render/ui';
import { SelectScene } from './select';

const LEVELS: RawLevel[] = rawLevels;
const META: { minPushes: number }[] = levelMeta;

const MOVE_DUR = 0.14; // 走一步的时长（秒）
const SWIPE = 20; // 滑动多少像素算一步

interface Anim {
  rec: MoveRecord;
  t: number;
  reverse: boolean; // 撤销时倒着放
}
interface Ring {
  x: number;
  y: number;
  t: number;
}
interface Geo {
  cell: number;
  ox: number;
  oy: number;
  top: number;
  headerBottom: number;
}

export class PlayScene implements Scene {
  private readonly level: Level;
  private readonly board: Board;
  private readonly spr: Sprites;
  private readonly geo: Geo;
  private readonly minPushes: number;

  private anim: Anim | null = null;
  private queue: Dir[] = [];
  private face: Dir = 1;
  private walk = 0;
  private swayK = 1; // 站立摇摆的幅度系数：起步走路时快速收到 0，停下后再慢慢放开
  private bump: { dir: Dir; t: number } | null = null;
  private rings: Ring[] = [];
  private win: { t: number; stars: number; fresh: boolean } | null = null;
  private toast = 0;
  private deadShown = false;

  private padHeld: { dir: Dir; id: number; held: number; last: number } | null = null;
  private swipe: { id: number; x: number; y: number } | null = null;
  private active = new Map<number, Button>();

  private readonly pad: Button[] = [];
  private readonly btnBack: Button;
  private readonly btnUndo: Button;
  private readonly btnRestart: Button;
  private readonly btnNext: Button;
  private readonly btnRetry: Button;
  private t = 0;

  constructor(private app: App, index: number) {
    this.level = parseLevel(LEVELS[index], index);
    this.minPushes = META[index]?.minPushes ?? 0;
    this.board = new Board(this.level);
    this.geo = this.computeGeo();
    this.spr = new Sprites(this.geo.cell, app.platform.screen.dpr, () => app.platform.createCanvas());

    const { W, H, safeTop, safeBottom } = app;
    const padBtn = H < 690 ? 52 : 58;
    const gap = 8;
    const size = padBtn * 3 + gap * 2;
    const cx = W / 2;
    const cy = H - safeBottom - 16 - size / 2;
    for (let d = 0; d < 4; d++) {
      const dir = d as Dir;
      this.pad.push(new Button(cx + DX[dir] * (padBtn + gap) - padBtn / 2, cy + DY[dir] * (padBtn + gap) - padBtn / 2, padBtn, padBtn, () => {}, 18));
    }
    const top = safeTop + 10;
    this.btnBack = new Button(14, top, 44, 44, () => app.go(new SelectScene(app)));
    this.btnRestart = new Button(W - 14 - 44, top, 44, 44, () => this.restart());
    this.btnUndo = new Button(W - 14 - 44 - 54, top, 44, 44, () => this.undo());

    const cw = 300;
    const ch = 336;
    const x = (W - cw) / 2;
    const y = (H - ch) / 2 - 10;
    const last = index === app.total - 1;
    this.btnNext = new Button(x + 24, y + 226, cw - 48, 50, () => {
      if (last) app.go(new SelectScene(app));
      else app.go(new PlayScene(app, index + 1));
    }, 25);
    this.btnRetry = new Button(x + 24, y + 288, cw - 48, 38, () => this.restart(), 19);
  }

  // 根据屏幕大小和关卡尺寸算出一格多大、棋盘放哪
  private computeGeo(): Geo {
    const { W, H, safeTop, safeBottom } = this.app;
    const padBtn = H < 690 ? 52 : 58;
    const padTop = H - safeBottom - 16 - (padBtn * 3 + 16);
    const top = safeTop + 10;
    const headerBottom = top + 44 + 8 + 30 + 6;
    const L = this.level;
    const cols = L.maxX - L.minX + 1;
    const rows = L.maxY - L.minY + 1;
    const availW = W - 22;
    const availH = padTop - 8 - headerBottom;
    const cell = Math.min(66, availW / cols, availH / (rows + 0.1));
    return {
      cell,
      ox: (W - cols * cell) / 2 - L.minX * cell,
      oy: headerBottom + (availH - rows * cell) / 2 - L.minY * cell,
      top,
      headerBottom,
    };
  }

  // ---------- 操作 ----------

  private step(dir: Dir): void {
    this.face = dir;
    if (this.win) return;
    if (this.anim) {
      // 上一步还没走完就先记下，走完立刻接上，连按才顺
      if (this.queue.length < 2) this.queue.push(dir);
      return;
    }
    const rec = this.board.tryMove(dir);
    if (rec) this.anim = { rec, t: 0, reverse: false };
    else this.bump = { dir, t: 0.001 };
  }

  private finish(): void {
    const a = this.anim;
    this.anim = null;
    if (!a) return;
    if (a.rec.pushed && !a.reverse && this.level.targets[a.rec.crateTo]) {
      const p = this.cellCenter(a.rec.crateTo);
      this.rings.push({ x: p.x, y: p.y, t: 0 });
      this.app.platform.vibrate();
    }
    if (a.reverse) return;
    if (this.board.solved) this.onWin();
    else if (this.board.deadlocked && !this.deadShown) {
      this.toast = 2.8;
      this.deadShown = true;
    }
  }

  private undo(): void {
    if (this.win) return;
    this.queue.length = 0;
    this.finish();
    const rec = this.board.undo();
    if (rec) {
      this.anim = { rec, t: 0, reverse: true };
      this.face = OPPOSITE[rec.dir];
    }
    this.toast = 0;
    this.deadShown = false;
  }

  private restart(): void {
    this.finish();
    this.board.restart();
    this.anim = null;
    this.bump = null;
    this.queue.length = 0;
    this.rings.length = 0;
    this.toast = 0;
    this.deadShown = false;
    this.win = null;
  }

  private onWin(): void {
    const idx = this.level.index;
    const p = this.app.progress;
    const stars = starsFor(this.board.pushes, this.minPushes);
    const prev: BestRecord | undefined = p.best[idx];
    const fresh = !prev || stars > prev.stars ||
      (stars === prev.stars && (this.board.pushes < prev.pushes ||
        (this.board.pushes === prev.pushes && this.board.moves < prev.moves)));
    if (fresh) p.best[idx] = { moves: this.board.moves, pushes: this.board.pushes, stars };
    p.unlocked = Math.max(p.unlocked, Math.min(this.app.total, idx + 2));
    saveProgress(this.app.platform.setStorage, p);
    this.win = { t: 0, stars, fresh };
    this.app.platform.vibrate();
  }

  // ---------- 每帧 ----------

  update(dt: number): void {
    this.t += dt;
    if (this.anim) {
      this.anim.t += dt / MOVE_DUR;
      if (this.anim.t >= 1) this.finish();
    } else if (this.bump) {
      this.bump.t += dt / 0.16;
      if (this.bump.t >= 1) this.bump = null;
    }
    if (this.anim && !this.anim.reverse) this.walk += dt * 9;
    const idle = this.anim && !this.anim.reverse ? 0 : 1;
    this.swayK += (idle - this.swayK) * Math.min(1, dt * 12);

    for (const r of this.rings) r.t += dt / 0.5;
    this.rings = this.rings.filter((r) => r.t < 1);
    if (this.toast > 0) this.toast -= dt;
    if (this.win) this.win.t += dt;

    if (!this.anim && !this.win && this.queue.length) {
      const next = this.queue.shift() as Dir;
      this.step(next);
    }
    const held = this.padHeld;
    if (held && !this.win) {
      held.held += dt;
      if (held.held > 0.32 && held.held - held.last >= 0.11) {
        held.last = held.held;
        this.step(held.dir);
      }
    }
  }

  // ---------- 触摸与键盘 ----------

  down(p: Pointer): void {
    const buttons = this.win ? [this.btnNext, this.btnRetry] : [this.btnBack, this.btnUndo, this.btnRestart];
    for (const b of buttons) {
      if (b.hit(p.x, p.y)) {
        b.pressed = true;
        this.active.set(p.id, b);
        return;
      }
    }
    if (this.win) return;
    this.pad.forEach((b, d) => {
      if (b.hit(p.x, p.y)) {
        b.pressed = true;
        this.padHeld = { dir: d as Dir, id: p.id, held: 0, last: 0 };
        this.step(d as Dir);
      }
    });
    if (this.padHeld) return;
    this.swipe = { id: p.id, x: p.x, y: p.y };
  }

  move(p: Pointer): void {
    const s = this.swipe;
    if (!s || s.id !== p.id || this.win) return;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    this.step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy > 0 ? 1 : 0);
    s.x = p.x;
    s.y = p.y;
  }

  up(p: Pointer): void {
    const b = this.active.get(p.id);
    if (b) {
      b.pressed = false;
      this.active.delete(p.id);
      if (b.hit(p.x, p.y)) b.onTap();
    }
    if (this.padHeld?.id === p.id) {
      this.pad[this.padHeld.dir].pressed = false;
      this.padHeld = null;
    }
    if (this.swipe?.id === p.id) this.swipe = null;
  }

  key(k: string): void {
    if (this.win) {
      if (k === 'Enter' || k === ' ') this.btnNext.onTap();
      return;
    }
    const map: Record<string, Dir> = { ArrowUp: 0, w: 0, ArrowDown: 1, s: 1, ArrowLeft: 2, a: 2, ArrowRight: 3, d: 3 };
    if (k in map) this.step(map[k]);
    else if (k === 'z' || k === 'Backspace') this.undo();
    else if (k === 'r') this.restart();
    else if (k === 'Escape') this.btnBack.onTap();
  }

  // ---------- 画面 ----------

  private cellCenter(i: number): { x: number; y: number } {
    const w = this.level.w;
    const x = i % w;
    return { x: this.geo.ox + (x + 0.5) * this.geo.cell, y: this.geo.oy + ((i - x) / w + 0.5) * this.geo.cell };
  }

  render(ctx: Ctx): void {
    const { app } = this;
    const { top, headerBottom } = this.geo;

    // 顶栏
    drawIconButton(ctx, this.btnBack, 'back');
    drawIconButton(ctx, this.btnUndo, 'undo');
    drawIconButton(ctx, this.btnRestart, 'restart');
    text(ctx, `第 ${this.level.index + 1} 关`, app.W / 2, top + 15, 18, C.ink, 700);
    text(ctx, this.level.name, app.W / 2, top + 34, 12, C.inkSoft);

    // 计数
    const y2 = top + 52;
    ctx.font = 'bold 14px sans-serif';
    const mw = (s: string): number => ctx.measureText(s).width;
    const moves = `步数 ${this.board.moves}`;
    const pushes = `推动 ${this.board.pushes}`;
    const par = `最优 ${this.minPushes} 推`;
    chip(ctx, 14, y2, mw(moves) + 24, 30, 'rgba(255,255,255,0.75)');
    text(ctx, moves, 26, y2 + 15.5, 14, C.ink, 700, 'left');
    chip(ctx, 14 + mw(moves) + 34, y2, mw(pushes) + 24, 30, 'rgba(255,255,255,0.75)');
    text(ctx, pushes, 26 + mw(moves) + 34, y2 + 15.5, 14, C.ink, 700, 'left');
    chip(ctx, app.W - 14 - mw(par) - 24, y2, mw(par) + 24, 30, C.accentSoft);
    text(ctx, par, app.W - 26, y2 + 15.5, 14, C.accentDark, 700, 'right');

    this.drawBoard(ctx);

    // 方向键
    this.pad.forEach((b, d) => drawPadButton(ctx, b, d as Dir));

    // 卡死提示
    if (this.toast > 0) {
      const k = Math.min(1, this.toast * 5, (2.8 - this.toast) * 5);
      ctx.globalAlpha = clamp01(k);
      const msg = '有箱子被顶进死角了，撤销一步或重开';
      ctx.font = '14px sans-serif';
      const tw = ctx.measureText(msg).width + 32;
      const ty = headerBottom + 4;
      chip(ctx, (app.W - tw) / 2, ty, tw, 36, 'rgba(74,48,60,0.86)');
      text(ctx, msg, app.W / 2, ty + 18.5, 14, '#FFF2F6');
      ctx.globalAlpha = 1;
    }

    if (this.win) this.drawWin(ctx);
  }

  private drawBoard(ctx: Ctx): void {
    const { cell, ox, oy } = this.geo;
    const L = this.level;
    const w = L.w;
    const a = this.anim;

    // 托住整个关卡的底板
    const m = cell * 0.2;
    const px = ox + L.minX * cell - m;
    const py = oy + L.minY * cell - m;
    const pw = (L.maxX - L.minX + 1) * cell + m * 2;
    const ph = (L.maxY - L.minY + 1) * cell + m * 2;
    ctx.shadowColor = C.shadow;
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 9;
    rr(ctx, px, py, pw, ph, cell * 0.3);
    ctx.fillStyle = C.plinth;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // 地板
    for (let i = 0; i < L.floors.length; i++) {
      if (!L.floors[i]) continue;
      const x = i % w;
      const y = (i - x) / w;
      ctx.drawImage((x + y) % 2 === 0 ? this.spr.floorA : this.spr.floorB, ox + x * cell, oy + y * cell, cell, cell);
    }
    // 目标点
    for (let i = 0; i < L.targets.length; i++) {
      if (!L.targets[i] || this.board.crates.has(i)) continue;
      const c = this.cellCenter(i);
      this.drawTarget(ctx, c.x, c.y, cell);
    }

    // 角色位置：正在走的话取起点到终点之间的插值
    let pfx: number;
    let pfy: number;
    if (a) {
      const k = easeOut(a.t);
      const from = a.reverse ? a.rec.playerTo : a.rec.playerFrom;
      const to = a.reverse ? a.rec.playerFrom : a.rec.playerTo;
      pfx = lerp(from % w, to % w, k);
      pfy = lerp((from - (from % w)) / w, (to - (to % w)) / w, k);
    } else {
      pfx = this.board.player % w;
      pfy = (this.board.player - pfx) / w;
    }
    if (this.bump) {
      const k = Math.sin(this.bump.t * Math.PI) * 0.1;
      pfx += DX[this.bump.dir] * k;
      pfy += DY[this.bump.dir] * k;
    }

    // 被推的箱子也在两个格子之间滑动
    const sliding = new Map<number, { x: number; y: number }>();
    if (a && a.rec.pushed) {
      const k = easeOut(a.t);
      const from = a.reverse ? a.rec.crateTo : a.rec.crateFrom;
      const to = a.reverse ? a.rec.crateFrom : a.rec.crateTo;
      sliding.set(a.reverse ? a.rec.crateFrom : a.rec.crateTo, {
        x: lerp(from % w, to % w, k),
        y: lerp((from - (from % w)) / w, (to - (to % w)) / w, k),
      });
    }

    // 从上到下画，下面的东西自然盖住上面的
    const items: { y: number; draw: () => void }[] = [];
    for (let i = 0; i < L.walls.length; i++) {
      if (!L.walls[i]) continue;
      const x = i % w;
      const y = (i - x) / w;
      items.push({ y, draw: () => ctx.drawImage(this.spr.wall, ox + x * cell, oy + y * cell, cell, cell) });
    }
    this.board.crates.forEach((i) => {
      const s = sliding.get(i);
      const fx = s ? s.x : i % w;
      const fy = s ? s.y : (i - (i % w)) / w;
      items.push({
        y: fy,
        draw: () => {
          const img = L.targets[i] ? this.spr.crateOk : this.spr.crate;
          ctx.drawImage(img, ox + fx * cell - this.spr.pad / 2, oy + fy * cell - this.spr.pad / 2 - this.spr.lift, cell + this.spr.pad, cell + this.spr.pad);
        },
      });
    });
    items.push({ y: pfy, draw: () => drawPlayer(ctx, ox + (pfx + 0.5) * cell, oy + (pfy + 0.5) * cell, cell * 1.15, this.face, this.walk, !!a && !a.reverse, this.t, this.swayK) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.draw();

    // 箱子归位时扩散的菱形光环
    for (const r of this.rings) {
      const k = easeOut(r.t);
      const rad = cell * (0.3 + k * 0.45);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(Math.PI / 4);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 3 * (1 - k) + 0.5;
      rr(ctx, -rad, -rad, rad * 2, rad * 2, rad * 0.3);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  private drawTarget(ctx: Ctx, cx: number, cy: number, s: number): void {
    const r = s * 0.24 * (1 + Math.sin(this.t * 3) * 0.035);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = 'rgba(39,164,126,0.55)';
    ctx.shadowBlur = s * 0.28;
    rr(ctx, -r, -r, r * 2, r * 2, r * 0.32);
    ctx.fillStyle = 'rgba(39,164,126,0.20)';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = C.accent;
    ctx.fill();
    ctx.restore();
  }

  private drawWin(ctx: Ctx): void {
    const w = this.win as { t: number; stars: number; fresh: boolean };
    const { app } = this;
    const cw = 300;
    const ch = 336;
    const x = (app.W - cw) / 2;
    const y = (app.H - ch) / 2 - 10;

    ctx.fillStyle = `rgba(74,48,60,${clamp01(w.t / 0.25) * 0.45})`;
    ctx.fillRect(0, 0, app.W, app.H);

    const k = backOut(clamp01((w.t - 0.12) / 0.32));
    if (k <= 0) return;
    ctx.save();
    ctx.translate(app.W / 2, y + ch / 2);
    ctx.scale(k, k);
    ctx.translate(-app.W / 2, -(y + ch / 2));
    ctx.shadowColor = C.shadow;
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    rr(ctx, x, y, cw, ch, 26);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const last = this.level.index === app.total - 1;
    text(ctx, last ? '全部通关' : '通关', app.W / 2, y + 46, 26, C.ink, 700);
    text(ctx, last ? '三十个仓库都清空了' : this.level.name, app.W / 2, y + 72, 13, C.inkSoft);

    // 三颗星依次弹出
    for (let i = 0; i < 3; i++) {
      const sk = backOut(clamp01((w.t - 0.35 - i * 0.14) / 0.3));
      if (sk <= 0) continue;
      const sx = app.W / 2 + (i - 1) * 58;
      const on = i < w.stars;
      ctx.save();
      ctx.translate(sx, y + 120);
      ctx.rotate((i - 1) * 0.16);
      ctx.scale(sk, sk);
      drawStar(ctx, 0, 1.5, 22, on ? C.goldDark : '#E8D1DC');
      drawStar(ctx, 0, 0, 21, on ? C.gold : '#F7EBF0');
      ctx.restore();
    }

    const best = app.progress.best[this.level.index];
    text(ctx, `步数 ${this.board.moves}    推动 ${this.board.pushes}`, app.W / 2, y + 170, 15, C.ink, 700);
    text(ctx, `最优解法只需 ${this.minPushes} 推`, app.W / 2, y + 194, 13, C.inkSoft);
    if (w.fresh && best) {
      ctx.font = 'bold 12px sans-serif';
      const lw = ctx.measureText('新纪录').width + 20;
      chip(ctx, app.W / 2 + 68, y + 159, lw, 22, C.accentSoft);
      text(ctx, '新纪录', app.W / 2 + 68 + lw / 2, y + 170.5, 12, C.accentDark, 700);
    }

    drawLabelButton(ctx, this.btnNext, last ? '回到选关' : '下一关', true);
    drawLabelButton(ctx, this.btnRetry, '再来一次', false);
    ctx.restore();
  }
}
