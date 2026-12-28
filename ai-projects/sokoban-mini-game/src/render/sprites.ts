// 地板、墙、箱子这些不动的图元，先按屏幕像素密度画到离屏画布上，之后每帧只做贴图，省得反复算阴影

import { Ctx, rr } from './gfx';
import { C } from './pal';

type Draw = (g: Ctx) => void;

export class Sprites {
  readonly pad: number; // 箱子图四周留给阴影的边
  readonly lift: number; // 箱子比地面抬起来的高度
  readonly floorA: any;
  readonly floorB: any;
  readonly wall: any;
  readonly crate: any;
  readonly crateOk: any;

  constructor(readonly cell: number, k: number, mk: () => any) {
    this.pad = Math.ceil(cell * 0.3);
    this.lift = Math.round(cell * 0.1);
    this.floorA = this.make(cell, cell, k, mk, (g) => tile(g, cell, C.floorA));
    this.floorB = this.make(cell, cell, k, mk, (g) => tile(g, cell, C.floorB));
    this.wall = this.make(cell, cell, k, mk, (g) => wall(g, cell));
    this.crate = this.make(cell + this.pad, cell + this.pad, k, mk, (g) => crate(g, cell, this.pad, false));
    this.crateOk = this.make(cell + this.pad, cell + this.pad, k, mk, (g) => crate(g, cell, this.pad, true));
  }

  private make(w: number, h: number, k: number, mk: () => any, draw: Draw): any {
    const c = mk();
    c.width = Math.ceil(w * k);
    c.height = Math.ceil(h * k);
    const g = c.getContext('2d');
    g.scale(k, k);
    draw(g);
    return c;
  }
}

function tile(g: Ctx, s: number, color: string): void {
  rr(g, 1, 1, s - 2, s - 2, s * 0.1);
  g.fillStyle = color;
  g.fill();
  // 上沿一条亮边、下沿一条暗边，木板就有了厚度
  g.fillStyle = 'rgba(255,255,255,0.30)';
  rr(g, s * 0.14, 1.6, s * 0.72, 1.6, 0.8);
  g.fill();
  g.fillStyle = 'rgba(140,80,105,0.08)';
  rr(g, s * 0.14, s - 3.4, s * 0.72, 1.6, 0.8);
  g.fill();
}

function wall(g: Ctx, s: number): void {
  const face = s - 3 - s * 0.18; // 顶面的高度，下面留一条立面
  rr(g, 1, 1 + s * 0.18, s - 2, s - 2 - s * 0.18, s * 0.08);
  g.fillStyle = C.wallSide;
  g.fill();

  const grad = g.createLinearGradient(0, 1, 0, 1 + face);
  grad.addColorStop(0, C.wallTopLight);
  grad.addColorStop(1, C.wallTop);
  rr(g, 1, 1, s - 2, face, s * 0.08);
  g.fillStyle = grad;
  g.fill();

  // 砖缝：上半一竖、下半两竖，错开成砌砖的样子
  g.strokeStyle = 'rgba(60,45,35,0.20)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(2, 1 + face * 0.5);
  g.lineTo(s - 2, 1 + face * 0.5);
  g.moveTo(s * 0.5, 2);
  g.lineTo(s * 0.5, 1 + face * 0.5);
  g.moveTo(s * 0.25, 1 + face * 0.5);
  g.lineTo(s * 0.25, 1 + face - 1);
  g.moveTo(s * 0.75, 1 + face * 0.5);
  g.lineTo(s * 0.75, 1 + face - 1);
  g.stroke();

  g.fillStyle = 'rgba(255,255,255,0.22)';
  rr(g, s * 0.12, 1.8, s * 0.76, 1.4, 0.7);
  g.fill();
}

// ---------- 木箱 ----------

type CratePal = Record<keyof typeof C.crateWood, string>;

// 和 gfx.rr 一样画圆角矩形，但不调用 beginPath，方便拼成 evenodd 的环形路径
function roundPath(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  g.moveTo(x + k, y);
  g.lineTo(x + w - k, y);
  g.quadraticCurveTo(x + w, y, x + w, y + k);
  g.lineTo(x + w, y + h - k);
  g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  g.lineTo(x + k, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - k);
  g.lineTo(x, y + k);
  g.quadraticCurveTo(x, y, x + k, y);
  g.closePath();
}

// 一条横向波浪木纹
function grainH(g: Ctx, x1: number, x2: number, y: number, amp: number, color: string, lw: number): void {
  const n = Math.max(3, Math.round((x2 - x1) / (amp * 7 + 4)));
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y);
  for (let i = 1; i <= n; i++) {
    const xa = x1 + ((x2 - x1) * (i - 1)) / n;
    const xb = x1 + ((x2 - x1) * i) / n;
    g.quadraticCurveTo((xa + xb) / 2, y + (i % 2 ? -amp : amp), xb, y);
  }
  g.stroke();
}

// 一条竖向波浪木纹（立面竖板和左右框条用）
function grainV(g: Ctx, y1: number, y2: number, x: number, amp: number, color: string, lw: number): void {
  const n = Math.max(2, Math.round((y2 - y1) / (amp * 7 + 4)));
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y1);
  for (let i = 1; i <= n; i++) {
    const ya = y1 + ((y2 - y1) * (i - 1)) / n;
    const yb = y1 + ((y2 - y1) * i) / n;
    g.quadraticCurveTo(x + (i % 2 ? -amp : amp), (ya + yb) / 2, x, yb);
  }
  g.stroke();
}

// 固定种子的伪随机，木纹位置每次都一样，不闪
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 木箱：外框木条（斜拼角、倒角高光、钉头）+ 三条横板嵌板（木纹、拼缝、木节）+ 有厚度的立面
// 所有尺寸都跟着格子大小 s 缩放；done 为 true 时换成薄荷绿的归位态
function crate(g: Ctx, s: number, pad: number, done: boolean): void {
  const P: CratePal = done ? C.crateJade : C.crateWood;
  const x0 = pad / 2;
  const w = s - 6;
  const topH = s - 10 - s * 0.16;
  const sideH = s - 2 - topH;
  const xL = x0 + 3;
  const yT = x0;
  const rad = s * 0.1;
  const lw = Math.max(1, s * 0.024);

  // 落地阴影
  g.save();
  g.shadowColor = P.glow;
  g.shadowBlur = done ? s * 0.3 : s * 0.12;
  g.shadowOffsetY = s * 0.1;
  rr(g, xL + 4, yT + 7, w - 4, topH + sideH - 5, s * 0.12);
  g.fillStyle = 'rgba(120,68,86,0.28)';
  g.fill();
  g.restore();

  // 立面（前侧木板）：竖板缝、横向木纹、顶面压下的阴影、底部压暗
  const sideY = yT + topH - 3;
  const sideBottom = sideY + sideH;
  const topEdgeY = yT + topH;
  const sh = sideBottom - topEdgeY;
  g.save();
  rr(g, xL, sideY, w, sideH, s * 0.07);
  g.clip();

  const sg = g.createLinearGradient(0, sideY, 0, sideBottom);
  sg.addColorStop(0, P.sideTop);
  sg.addColorStop(0.5, P.side);
  sg.addColorStop(1, P.sideLow);
  g.fillStyle = sg;
  g.fillRect(xL, sideY, w, sideH);

  const vlw = Math.max(1, s * 0.02);
  for (const k of [1, 2]) {
    const gx = xL + (w * k) / 3;
    g.strokeStyle = P.seamDark;
    g.lineWidth = vlw;
    g.beginPath();
    g.moveTo(gx, topEdgeY);
    g.lineTo(gx, sideBottom);
    g.stroke();
    g.strokeStyle = P.seamLight;
    g.lineWidth = vlw * 0.75;
    g.beginPath();
    g.moveTo(gx + vlw * 0.9, topEdgeY);
    g.lineTo(gx + vlw * 0.9, sideBottom);
    g.stroke();
  }
  for (const [f, a] of [[0.44, 0.28], [0.76, 0.18]] as [number, number][]) {
    grainH(g, xL + w * 0.04, xL + w * 0.96, topEdgeY + sh * f, sh * 0.07, `rgba(${P.grain},${a})`, Math.max(0.8, s * 0.014));
  }
  let gg = g.createLinearGradient(0, topEdgeY, 0, topEdgeY + sh * 0.62);
  gg.addColorStop(0, 'rgba(36,17,4,0.48)');
  gg.addColorStop(1, 'rgba(36,17,4,0)');
  g.fillStyle = gg;
  g.fillRect(xL, topEdgeY, w, sh * 0.62);
  gg = g.createLinearGradient(0, sideBottom - sh * 0.46, 0, sideBottom);
  gg.addColorStop(0, 'rgba(30,15,3,0)');
  gg.addColorStop(1, 'rgba(30,15,3,0.36)');
  g.fillStyle = gg;
  g.fillRect(xL, sideBottom - sh * 0.46, w, sh * 0.46);
  g.restore();

  // 顶面
  const inset = s * 0.13;
  const px = xL + inset;
  const py = yT + inset;
  const pw = w - inset * 2;
  const ph = topH - inset * 2;
  const prad = s * 0.04;

  g.save();
  rr(g, xL, yT, w, topH, rad);
  g.clip();

  // 内嵌板底色
  const pg = g.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, P.panelTop);
  pg.addColorStop(1, P.panel);
  g.fillStyle = pg;
  g.fillRect(px, py, pw, ph);

  // 三条横板：每块板亮暗过渡、深浅木纹、拼缝、木节
  g.save();
  rr(g, px, py, pw, ph, prad);
  g.clip();
  const plankH = ph / 3;
  for (let k = 0; k < 3; k++) {
    const y0 = py + plankH * k;
    const bg = g.createLinearGradient(0, y0, 0, y0 + plankH);
    bg.addColorStop(0, 'rgba(255,240,208,0.22)');
    bg.addColorStop(0.5, 'rgba(255,240,208,0.02)');
    bg.addColorStop(1, 'rgba(100,52,16,0.13)');
    g.fillStyle = bg;
    g.fillRect(px, y0, pw, plankH);
  }
  const rnd = rng(20261228);
  const glw = Math.max(0.8, s * 0.016);
  for (let k = 0; k < 3; k++) {
    const y0 = py + plankH * k;
    grainH(
      g,
      px + pw * (0.04 + rnd() * 0.1),
      px + pw * (0.84 + rnd() * 0.12),
      y0 + plankH * (0.32 + rnd() * 0.08),
      plankH * (0.07 + rnd() * 0.05),
      `rgba(${P.grain},${0.2 + rnd() * 0.12})`,
      glw,
    );
    grainH(
      g,
      px + pw * (0.1 + rnd() * 0.14),
      px + pw * (0.72 + rnd() * 0.16),
      y0 + plankH * (0.62 + rnd() * 0.1),
      plankH * 0.06,
      'rgba(255,242,214,0.26)',
      glw * 0.9,
    );
  }
  // 中间那条板上的木节
  {
    const kx = px + pw * 0.71;
    const ky = py + plankH * 1.52;
    const kr = s * 0.03;
    g.strokeStyle = `rgba(${P.grain},0.36)`;
    g.lineWidth = Math.max(0.8, s * 0.012);
    g.beginPath();
    g.ellipse(kx, ky, kr * 1.6, kr, -0.22, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = `rgba(${P.grain},0.32)`;
    g.beginPath();
    g.ellipse(kx, ky, kr * 0.8, kr * 0.5, -0.22, 0, Math.PI * 2);
    g.fill();
  }
  // 拼缝：深色缝线 + 下沿亮线
  const slw = Math.max(1, s * 0.02);
  for (const k of [1, 2]) {
    const gy = py + plankH * k;
    g.strokeStyle = P.seamDark;
    g.lineWidth = slw;
    g.beginPath();
    g.moveTo(px, gy);
    g.lineTo(px + pw, gy);
    g.stroke();
    g.strokeStyle = P.seamLight;
    g.lineWidth = Math.max(0.8, s * 0.012);
    g.beginPath();
    g.moveTo(px, gy + slw * 0.95);
    g.lineTo(px + pw, gy + slw * 0.95);
    g.stroke();
  }

  // 内嵌阴影：上、左压暗，下、右提亮
  const d = Math.max(2, s * 0.085);
  let ig = g.createLinearGradient(0, py, 0, py + d);
  ig.addColorStop(0, 'rgba(68,33,8,0.44)');
  ig.addColorStop(1, 'rgba(68,33,8,0)');
  g.fillStyle = ig;
  g.fillRect(px, py, pw, d);

  ig = g.createLinearGradient(px, 0, px + d * 0.72, 0);
  ig.addColorStop(0, 'rgba(68,33,8,0.34)');
  ig.addColorStop(1, 'rgba(68,33,8,0)');
  g.fillStyle = ig;
  g.fillRect(px, py, d * 0.72, ph);

  ig = g.createLinearGradient(0, py + ph - d * 0.55, 0, py + ph);
  ig.addColorStop(0, 'rgba(255,242,214,0)');
  ig.addColorStop(1, 'rgba(255,242,214,0.34)');
  g.fillStyle = ig;
  g.fillRect(px, py + ph - d * 0.55, pw, d * 0.55);

  ig = g.createLinearGradient(px + pw - d * 0.45, 0, px + pw, 0);
  ig.addColorStop(0, 'rgba(255,242,214,0)');
  ig.addColorStop(1, 'rgba(255,242,214,0.26)');
  g.fillStyle = ig;
  g.fillRect(px + pw - d * 0.45, py, d * 0.45, ph);

  rr(g, px, py, pw, ph, prad);
  g.strokeStyle = 'rgba(78,38,10,0.46)';
  g.lineWidth = Math.max(1, s * 0.016);
  g.stroke();
  g.restore();

  // 外框木条：外框减去嵌板，evenodd 填成一圈
  g.beginPath();
  roundPath(g, xL, yT, w, topH, rad);
  roundPath(g, px, py, pw, ph, prad);
  const fg = g.createLinearGradient(xL, yT, xL + w * 0.62, yT + topH);
  fg.addColorStop(0, P.frameTop);
  fg.addColorStop(0.55, P.frame);
  fg.addColorStop(1, P.frameLow);
  g.fillStyle = fg;
  g.fill('evenodd');

  // 框条上的木纹：上下横条横纹、左右竖条竖纹
  const flw = Math.max(0.8, s * 0.014);
  const fa = 0.24;
  grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + topH - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + w - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);

  // 45° 斜拼角：一条深缝配一条浅线
  const mlw = Math.max(1, s * 0.018);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(92,46,12,0.42)';
  g.lineWidth = mlw;
  g.beginPath();
  g.moveTo(xL, yT);
  g.lineTo(px, py);
  g.moveTo(xL + w, yT);
  g.lineTo(px + pw, py);
  g.moveTo(xL, yT + topH);
  g.lineTo(px, py + ph);
  g.moveTo(xL + w, yT + topH);
  g.lineTo(px + pw, py + ph);
  g.stroke();
  g.strokeStyle = 'rgba(255,242,214,0.30)';
  g.lineWidth = mlw * 0.7;
  g.beginPath();
  g.moveTo(xL + mlw * 1.1, yT + mlw * 0.6);
  g.lineTo(px - mlw * 0.4, py + mlw * 0.5);
  g.moveTo(xL + w - mlw * 1.1, yT + mlw * 0.6);
  g.lineTo(px + pw + mlw * 0.4, py + mlw * 0.5);
  g.moveTo(xL + mlw * 1.1, yT + topH - mlw * 0.6);
  g.lineTo(px - mlw * 0.4, py + ph - mlw * 0.5);
  g.moveTo(xL + w - mlw * 1.1, yT + topH - mlw * 0.6);
  g.lineTo(px + pw + mlw * 0.4, py + ph - mlw * 0.5);
  g.stroke();

  // 外沿倒角：左上受光、右下背光
  const rim = g.createLinearGradient(xL, yT, xL + w, yT + topH);
  rim.addColorStop(0, 'rgba(255,250,238,0.66)');
  rim.addColorStop(0.42, 'rgba(255,250,238,0.06)');
  rim.addColorStop(0.58, 'rgba(66,32,8,0.05)');
  rim.addColorStop(1, 'rgba(66,32,8,0.44)');
  rr(g, xL + lw * 0.55, yT + lw * 0.55, w - lw * 1.1, topH - lw * 1.1, rad - lw * 0.5);
  g.strokeStyle = rim;
  g.lineWidth = lw * 1.35;
  g.stroke();

  // 内沿倒角：上、左是框条侧壁（背光），下、右受光
  const lip = g.createLinearGradient(px, py, px + pw, py + ph);
  lip.addColorStop(0, 'rgba(66,32,8,0.5)');
  lip.addColorStop(0.45, 'rgba(66,32,8,0.06)');
  lip.addColorStop(0.55, 'rgba(255,244,222,0.06)');
  lip.addColorStop(1, 'rgba(255,244,222,0.48)');
  rr(g, px, py, pw, ph, prad);
  g.strokeStyle = lip;
  g.lineWidth = lw * 1.1;
  g.stroke();

  // 左上角一层柔和的斜向反光
  const sheen = g.createLinearGradient(xL, yT, xL + w * 0.72, yT + topH * 0.72);
  sheen.addColorStop(0, 'rgba(255,255,255,0.24)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(xL, yT, w, topH);

  // 四颗钉头：小投影 + 径向渐变 + 描边
  const nr = Math.max(1.4, s * 0.03);
  const nails: [number, number][] = [
    [xL + inset * 0.5, yT + inset * 0.5],
    [xL + w - inset * 0.5, yT + inset * 0.5],
    [xL + inset * 0.5, yT + topH - inset * 0.5],
    [xL + w - inset * 0.5, yT + topH - inset * 0.5],
  ];
  for (const [nx, ny] of nails) {
    g.fillStyle = 'rgba(58,29,7,0.38)';
    g.beginPath();
    g.arc(nx + nr * 0.28, ny + nr * 0.34, nr * 1.08, 0, Math.PI * 2);
    g.fill();
    const ng = g.createRadialGradient(nx - nr * 0.36, ny - nr * 0.36, nr * 0.08, nx, ny, nr * 1.05);
    ng.addColorStop(0, P.nailHi);
    ng.addColorStop(0.5, P.nailMid);
    ng.addColorStop(1, P.nailLo);
    g.fillStyle = ng;
    g.beginPath();
    g.arc(nx, ny, nr, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(66,35,10,0.55)';
    g.lineWidth = Math.max(0.6, s * 0.009);
    g.stroke();
  }
  g.restore(); // 结束顶面裁剪

  // 外轮廓
  rr(g, xL, yT, w, topH, rad);
  g.strokeStyle = P.edge;
  g.lineWidth = Math.max(1.2, s * 0.024);
  g.stroke();
}
