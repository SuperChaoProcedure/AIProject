// 箱子纹理升级 · 效果预览图（开发用一次性脚本，不属于游戏包）
// 复用游戏真实的 floor / wall / 小羊绘制代码，对比「现在」与「加了纹理」的箱子，并给出放进关卡里的实际效果
import { Sprites } from '../../../ai-projects/sokoban-mini-game/src/render/sprites';
import { drawPlayer } from '../../../ai-projects/sokoban-mini-game/src/render/player';
import { C } from '../../../ai-projects/sokoban-mini-game/src/render/pal';
import { rr } from '../../../ai-projects/sokoban-mini-game/src/render/gfx';

type G = CanvasRenderingContext2D;
const K = 2; // 画布统一 2 倍像素密度
const mk = (): HTMLCanvasElement => document.createElement('canvas');

function makeSprite(w: number, h: number, draw: (g: G) => void): HTMLCanvasElement {
  const c = mk();
  c.width = Math.ceil(w * K);
  c.height = Math.ceil(h * K);
  const g = c.getContext('2d')!;
  g.scale(K, K);
  draw(g);
  return c;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundPath(g: G, x: number, y: number, w: number, h: number, r: number): void {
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

function grainH(g: G, x1: number, x2: number, y: number, amp: number, color: string, lw: number): void {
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

function grainV(g: G, y1: number, y2: number, x: number, amp: number, color: string, lw: number): void {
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

// ============ 现在的箱子（等比放大版，和 sprites.ts 里现有实现一致） ============
function crateOld(g: G, s: number, pad: number, done: boolean): void {
  const q = s / 60;
  const x0 = pad / 2;
  const w = s - 6 * q;
  const topH = s - 10 * q - s * 0.16;
  const edge = done ? C.accent : C.crateDark;
  const line = done ? C.accent : C.crateLine;

  g.shadowColor = done ? 'rgba(39,164,126,0.60)' : C.shadow;
  g.shadowBlur = done ? s * 0.3 : s * 0.12;
  g.shadowOffsetY = s * 0.1;
  rr(g, x0 + 5 * q, x0 + 6 * q, w - 4 * q, w - 4 * q, s * 0.12);
  g.fillStyle = 'rgba(120,68,86,0.28)';
  g.fill();
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;

  rr(g, x0 + 3 * q, x0 + topH - 3 * q, w, s - 2 * q - topH, s * 0.07);
  g.fillStyle = done ? C.accentDark : C.crateSide;
  g.fill();

  const grad = g.createLinearGradient(0, x0, 0, x0 + topH);
  grad.addColorStop(0, C.crateLight);
  grad.addColorStop(1, C.crate);
  rr(g, x0 + 3 * q, x0, w, topH, s * 0.1);
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 1.5 * q;
  g.strokeStyle = edge;
  g.stroke();

  const inset = s * 0.13;
  rr(g, x0 + 3 * q + inset, x0 + inset, w - inset * 2, topH - inset * 2, s * 0.05);
  g.strokeStyle = line;
  g.lineWidth = 1.5 * q;
  g.stroke();
  g.fillStyle = line;
  for (const [nx, ny] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    g.beginPath();
    g.arc(x0 + 3 * q + inset + nx * (w - inset * 2), x0 + inset + ny * (topH - inset * 2), s * 0.028, 0, Math.PI * 2);
    g.fill();
  }

  g.save();
  rr(g, x0 + 3 * q, x0, w, topH, s * 0.1);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.beginPath();
  g.moveTo(x0, x0);
  g.lineTo(x0 + w * 0.55, x0);
  g.lineTo(x0, x0 + topH * 0.55);
  g.closePath();
  g.fill();
  g.restore();
}

// ============ 升级后的箱子 ============
const NORMAL = {
  frameTop: '#F4C98C',
  frame: '#DFA560',
  frameDark: '#BE8444',
  panelTop: '#E2AB66',
  panel: '#D0924B',
  panelDark: '#B67737',
  sideTop: '#9C6837',
  side: '#875529',
  sideBottom: '#6A421C',
  edge: '#A56C37',
  seamDark: 'rgba(92,46,12,0.58)',
  seamLight: 'rgba(255,238,200,0.46)',
  grain: '116,62,20',
  nailHi: '#FFF4D9',
  nailMid: '#D9A25C',
  nailLo: '#7A4A1D',
  glow: 'rgba(120,68,86,0.20)',
};

const DONE = {
  frameTop: '#7BE2BE',
  frame: '#36B98F',
  frameDark: '#1F8364',
  panelTop: '#DCF5EC',
  panel: '#C1ECDD',
  panelDark: '#A2DEC9',
  sideTop: '#2C9F7E',
  side: '#1E8162',
  sideBottom: '#15614A',
  edge: '#27A47E',
  seamDark: 'rgba(16,90,66,0.50)',
  seamLight: 'rgba(244,255,251,0.55)',
  grain: '18,96,70',
  nailHi: '#F4FFFA',
  nailMid: '#86DCC0',
  nailLo: '#14604A',
  glow: 'rgba(39,164,126,0.60)',
};

function crateTex(g: G, s: number, pad: number, done: boolean): void {
  const P = done ? DONE : NORMAL;
  const x0 = pad / 2;
  const w = s - 6;
  const topH = s - 10 - s * 0.16;
  const sideH = s - 2 - topH;
  const xL = x0 + 3;
  const yT = x0;
  const rad = s * 0.1;
  const lw = Math.max(1, s * 0.024);

  // ---- 1. 落地阴影 ----
  g.save();
  g.shadowColor = P.glow;
  g.shadowBlur = done ? s * 0.3 : s * 0.12;
  g.shadowOffsetY = s * 0.1;
  rr(g, xL + 4, yT + 7, w - 4, topH + sideH - 5, s * 0.12);
  g.fillStyle = 'rgba(120,68,86,0.28)';
  g.fill();
  g.restore();

  // ---- 2. 立面（前侧木板） ----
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
  sg.addColorStop(1, P.sideBottom);
  g.fillStyle = sg;
  g.fillRect(xL, sideY, w, sideH);

  // 竖板缝：深缝 + 缝边亮线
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
  // 横向木纹
  for (const [f, a] of [[0.44, 0.28], [0.76, 0.18]] as [number, number][]) {
    grainH(g, xL + w * 0.04, xL + w * 0.96, topEdgeY + sh * f, sh * 0.07, `rgba(${P.grain},${a})`, Math.max(0.8, s * 0.014));
  }
  // 顶面压在立面上的阴影
  let gg = g.createLinearGradient(0, topEdgeY, 0, topEdgeY + sh * 0.62);
  gg.addColorStop(0, 'rgba(36,17,4,0.48)');
  gg.addColorStop(1, 'rgba(36,17,4,0)');
  g.fillStyle = gg;
  g.fillRect(xL, topEdgeY, w, sh * 0.62);
  // 底部压暗
  gg = g.createLinearGradient(0, sideBottom - sh * 0.46, 0, sideBottom);
  gg.addColorStop(0, 'rgba(30,15,3,0)');
  gg.addColorStop(1, 'rgba(30,15,3,0.36)');
  g.fillStyle = gg;
  g.fillRect(xL, sideBottom - sh * 0.46, w, sh * 0.46);
  g.restore();

  // ---- 3. 顶面 ----
  const inset = s * 0.13;
  const px = xL + inset;
  const py = yT + inset;
  const pw = w - inset * 2;
  const ph = topH - inset * 2;
  const prad = s * 0.04;

  g.save();
  rr(g, xL, yT, w, topH, rad);
  g.clip();

  // 3a. 内嵌板底色
  const pg = g.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, P.panelTop);
  pg.addColorStop(1, P.panel);
  g.fillStyle = pg;
  g.fillRect(px, py, pw, ph);

  // 3b. 三条横板 + 木纹 + 木节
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
    // 一条深纹、一条浅纹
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

  // 3c. 内嵌阴影：上、左压暗，下、右提亮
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

  // 嵌板内沿描边
  rr(g, px, py, pw, ph, prad);
  g.strokeStyle = 'rgba(78,38,10,0.46)';
  g.lineWidth = Math.max(1, s * 0.016);
  g.stroke();
  g.restore();

  // 3d. 外框木条：外框减去嵌板，evenodd 填成一圈
  g.beginPath();
  roundPath(g, xL, yT, w, topH, rad);
  roundPath(g, px, py, pw, ph, prad);
  const fg = g.createLinearGradient(xL, yT, xL + w * 0.62, yT + topH);
  fg.addColorStop(0, P.frameTop);
  fg.addColorStop(0.55, P.frame);
  fg.addColorStop(1, P.frameDark);
  g.fillStyle = fg;
  g.fill('evenodd');

  // 框条上的木纹（上下横条横纹、左右竖条竖纹）
  const flw = Math.max(0.8, s * 0.014);
  const fa = 0.24;
  grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + topH - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
  grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + w - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);

  // 45° 斜拼角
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

  // 3e. 外沿倒角：左上受光、右下背光
  const rim = g.createLinearGradient(xL, yT, xL + w, yT + topH);
  rim.addColorStop(0, 'rgba(255,250,238,0.66)');
  rim.addColorStop(0.42, 'rgba(255,250,238,0.06)');
  rim.addColorStop(0.58, 'rgba(66,32,8,0.05)');
  rim.addColorStop(1, 'rgba(66,32,8,0.44)');
  rr(g, xL + lw * 0.55, yT + lw * 0.55, w - lw * 1.1, topH - lw * 1.1, rad - lw * 0.5);
  g.strokeStyle = rim;
  g.lineWidth = lw * 1.35;
  g.stroke();

  // 3f. 内沿倒角：上、左是框条侧壁（背光），下、右受光
  const lip = g.createLinearGradient(px, py, px + pw, py + ph);
  lip.addColorStop(0, 'rgba(66,32,8,0.5)');
  lip.addColorStop(0.45, 'rgba(66,32,8,0.06)');
  lip.addColorStop(0.55, 'rgba(255,244,222,0.06)');
  lip.addColorStop(1, 'rgba(255,244,222,0.48)');
  rr(g, px, py, pw, ph, prad);
  g.strokeStyle = lip;
  g.lineWidth = lw * 1.1;
  g.stroke();

  // 3g. 左上角一层柔和的斜向反光
  const sheen = g.createLinearGradient(xL, yT, xL + w * 0.72, yT + topH * 0.72);
  sheen.addColorStop(0, 'rgba(255,255,255,0.24)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(xL, yT, w, topH);

  // 3h. 四颗钉头：小投影 + 径向渐变 + 描边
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

  // ---- 4. 外轮廓 ----
  rr(g, xL, yT, w, topH, rad);
  g.strokeStyle = P.edge;
  g.lineWidth = Math.max(1.2, s * 0.024);
  g.stroke();
}

// ============ 预览图排版 ============

function txt(g: G, str: string, x: number, y: number, size: number, color: string, weight = 400, align: CanvasTextAlign = 'left'): void {
  g.font = `${weight >= 600 ? 'bold' : 'normal'} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function card(g: G, x: number, y: number, w: number, h: number): void {
  g.save();
  g.shadowColor = 'rgba(120,68,86,0.16)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 10;
  rr(g, x, y, w, h, 26);
  g.fillStyle = 'rgba(255,255,255,0.84)';
  g.fill();
  g.restore();
  rr(g, x, y, w, h, 26);
  g.strokeStyle = 'rgba(240,215,225,0.95)';
  g.lineWidth = 1.5;
  g.stroke();
}

function tag(g: G, str: string, x: number, y: number, fill: string, color: string): void {
  g.font = 'bold 13px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  const w = g.measureText(str).width + 22;
  rr(g, x, y, w, 26, 13);
  g.fillStyle = fill;
  g.fill();
  txt(g, str, x + w / 2, y + 13.5, 13, color, 700, 'center');
}

function drawTarget(g: G, cx: number, cy: number, s: number): void {
  const r = s * 0.24;
  g.save();
  g.translate(cx, cy);
  g.rotate(Math.PI / 4);
  g.shadowColor = 'rgba(39,164,126,0.55)';
  g.shadowBlur = s * 0.28;
  rr(g, -r, -r, r * 2, r * 2, r * 0.32);
  g.fillStyle = 'rgba(39,164,126,0.20)';
  g.fill();
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.strokeStyle = C.accent;
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, s * 0.045, 0, Math.PI * 2);
  g.fillStyle = C.accent;
  g.fill();
  g.restore();
}

// 用真实的地板、墙、小羊贴图拼一小块关卡，箱子用新版
function drawMock(g: G, ox: number, oy: number, cell: number): void {
  const spr = new Sprites(cell, K, mk);
  const pad = Math.ceil(cell * 0.3);
  const lift = Math.round(cell * 0.1);
  const crateSpr = makeSprite(cell + pad, cell + pad, (c) => crateTex(c, cell, pad, false));
  const crateOkSpr = makeSprite(cell + pad, cell + pad, (c) => crateTex(c, cell, pad, true));

  const L = ['#######', '#     #', '# $ . #', '#  @$ #', '# *   #', '#######'];
  const rows = L.length;
  const cols = L[0].length;

  // 底板
  const m = cell * 0.2;
  g.save();
  g.shadowColor = C.shadow;
  g.shadowBlur = 20;
  g.shadowOffsetY = 9;
  rr(g, ox - m, oy - m, cols * cell + m * 2, rows * cell + m * 2, cell * 0.3);
  g.fillStyle = C.plinth;
  g.fill();
  g.restore();

  // 地板
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (L[y][x] === '#') continue;
      g.drawImage((x + y) % 2 === 0 ? spr.floorA : spr.floorB, ox + x * cell, oy + y * cell, cell, cell);
    }
  }
  // 目标点（没被箱子压住的）
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (L[y][x] === '.') drawTarget(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell);
    }
  }

  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = L[y][x];
      if (ch === '#') {
        items.push({ y, draw: () => g.drawImage(spr.wall, ox + x * cell, oy + y * cell, cell, cell) });
      } else if (ch === '$' || ch === '*') {
        const img = ch === '*' ? crateOkSpr : crateSpr;
        items.push({
          y,
          draw: () => g.drawImage(img, ox + x * cell - pad / 2, oy + y * cell - pad / 2 - lift, cell + pad, cell + pad),
        });
      } else if (ch === '@') {
        items.push({ y, draw: () => drawPlayer(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 1.15, 3, 0, false) });
      }
    }
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
}

function main(): void {
  const W = 1200;
  const H = 900;
  const cv = document.getElementById('sheet') as HTMLCanvasElement;
  cv.width = W * K;
  cv.height = H * K;
  const g = cv.getContext('2d')!;
  g.scale(K, K);

  // 背景：和游戏一样的浅粉渐变 + 柔和色块
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.bgTop);
  bg.addColorStop(1, C.bgBottom);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const blobs: [number, number, number, string][] = [
    [W * 0.06, H * 0.14, W * 0.4, C.blobA],
    [W * 0.96, H * 0.4, W * 0.38, C.blobB],
    [W * 0.2, H * 0.94, W * 0.42, C.blobC],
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

  // 标题
  txt(g, '箱子纹理升级 · 效果预览', 40, 44, 27, C.ink, 700);
  txt(g, '保留原来的圆角木箱造型与浅粉配色，只叠加木纹、拼板缝、框条倒角和钉头高光；全部用 Canvas 2D 绘制，不新增图片素材', 40, 80, 13.5, C.inkSoft);

  // 三张对比卡
  const cardY = 108;
  const cardH = 406;
  const cardW = 357;
  const xs = [40, 421, 802];
  const bigS = 186;
  const bigPad = Math.ceil(bigS * 0.3);
  const bigSize = bigS + bigPad;
  const oldBig = makeSprite(bigSize, bigSize, (c) => crateOld(c, bigS, bigPad, false));
  const newBig = makeSprite(bigSize, bigSize, (c) => crateTex(c, bigS, bigPad, false));
  const doneBig = makeSprite(bigSize, bigSize, (c) => crateTex(c, bigS, bigPad, true));
  const cards: { tag: string; tagFill: string; tagColor: string; img: HTMLCanvasElement; cap: string; sub: string }[] = [
    { tag: '现在', tagFill: '#F3E6EC', tagColor: C.inkSoft, img: oldBig, cap: '平面色块 + 内框 + 四颗圆点钉', sub: '顶部只有一层渐变和一道三角反光' },
    { tag: '升级后', tagFill: C.accentSoft, tagColor: C.accentDark, img: newBig, cap: '木纹 · 拼板缝 · 倒角 · 钉头', sub: '左上受光、右下背光，侧面有厚度和压影' },
    { tag: '升级后 · 归位态', tagFill: C.accentSoft, tagColor: C.accentDark, img: doneBig, cap: '薄荷绿归位态保留全部纹理', sub: '框条和侧面换成绿色，嵌板是浅薄荷色木板' },
  ];
  cards.forEach((cd, i) => {
    const x = xs[i];
    card(g, x, cardY, cardW, cardH);
    tag(g, cd.tag, x + 18, cardY + 16, cd.tagFill, cd.tagColor);
    const cx = x + cardW / 2;
    g.drawImage(cd.img, cx - bigSize / 2, cardY + 58, bigSize, bigSize);
    txt(g, cd.cap, cx, cardY + 340, 15, C.ink, 700, 'center');
    txt(g, cd.sub, cx, cardY + 366, 12.5, C.inkSoft, 400, 'center');
  });

  // 底部：实际关卡效果
  txt(g, '放进关卡里的样子（游戏内实际大小）', 40, 556, 17, C.ink, 700);
  drawMock(g, 439, 584, 46);

  // 左侧说明
  const bullets: [string, string][] = [
    ['木板拼缝', '内嵌板分成三条横板，深色缝线 + 缝边亮线'],
    ['木纹', '每块板一深一浅两条波浪纹，中间板带一个木节'],
    ['外框倒角', '45° 斜拼角，外沿左上受光、右下背光'],
    ['钉头', '径向渐变高光 + 小投影，四角各一颗'],
    ['立面', '竖板缝、顶面压下的阴影、底部压暗'],
  ];
  bullets.forEach(([k, v], i) => {
    const y = 600 + i * 46;
    g.fillStyle = C.accent;
    g.beginPath();
    g.arc(46, y, 3.5, 0, Math.PI * 2);
    g.fill();
    txt(g, k, 60, y, 14.5, C.ink, 700);
    txt(g, v, 60, y + 20, 12.5, C.inkSoft);
  });

  // 右侧说明卡
  const nx = 826;
  const ny = 590;
  const nw = 334;
  const nh = 270;
  card(g, nx, ny, nw, nh);
  txt(g, '改动说明', nx + 22, ny + 32, 15, C.ink, 700);
  const notes = [
    '· 只改 src/render/sprites.ts 里的 crate()',
    '· 配色沿用 pal.ts 的暖木色，归位态沿用薄荷绿',
    '· 纯 Canvas 2D 矢量绘制，不新增图片资源',
    '· 仍预渲染成离屏贴图，游戏运行时不掉帧',
    '· 参数全部随格子尺寸缩放，大小屏都清晰',
  ];
  notes.forEach((s, i) => txt(g, s, nx + 22, ny + 68 + i * 34, 13, C.inkSoft));

  txt(g, '确认方向后就把 crate() 换进项目，重新构建并截真实关卡图复核', 40, 878, 12, C.inkFaint);
}

main();
