// 小羊 · 软萌喜庆版 效果预览图（开发用一次性脚本，不属于游戏包）
// 思路：保留现在这只小羊的干净轮廓和比例，只把眼睛稍微放大、加上棕琥珀渐变的眼珠和柔和腮红，
// 羊毛用柔和渐变做出蓬松体积，围巾加一颗小金铃铛；左右侧脸让羊毛帽跟着脸走，五官收在脸里
import { Sprites } from '../../../ai-projects/sokoban-mini-game/src/render/sprites';
import { drawPlayer } from '../../../ai-projects/sokoban-mini-game/src/render/player';
import { C } from '../../../ai-projects/sokoban-mini-game/src/render/pal';
import { rr } from '../../../ai-projects/sokoban-mini-game/src/render/gfx';

type G = CanvasRenderingContext2D;
type Dir = 0 | 1 | 2 | 3;
const K = 2;
const mk = (): HTMLCanvasElement => document.createElement('canvas');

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

// ============ 现在的小羊 ============
function drawNow(g: G, cx: number, cy: number, s: number, dir: Dir): void {
  drawPlayer(g, cx, cy, s, dir, 0, false);
}

// ============ 软萌版小羊 ============
const WOOL_EDGE = '#EADCE3';
const WOOL_CURL = '#E8D7DE';
const EYE_DARK = '#4A2A1A';
const MOUTH = '#B96F61';
const BROW = '#D2A67F';

type Puff = [number, number, number]; // 相对偏移与半径（单位由调用方定）

// 一团羊毛：描边色打底 + 整体裁剪后叠一层左上亮、右下暖灰的柔和渐变，再点几笔卷毛
function woolCloud(ctx: G, cx: number, cy: number, u: number, list: Puff[], curls: Puff[]): void {
  const edge = u * 0.065;
  let minX = 1e9;
  let minY = 1e9;
  let maxX = -1e9;
  let maxY = -1e9;

  ctx.fillStyle = WOOL_EDGE;
  for (const [dx, dy, rad] of list) {
    const x = cx + dx * u;
    const y = cy + dy * u;
    const R = rad * u;
    ctx.beginPath();
    ctx.arc(x, y, R + edge, 0, Math.PI * 2);
    ctx.fill();
    minX = Math.min(minX, x - R);
    maxX = Math.max(maxX, x + R);
    minY = Math.min(minY, y - R);
    maxY = Math.max(maxY, y + R);
  }

  ctx.save();
  ctx.beginPath();
  for (const [dx, dy, rad] of list) {
    const x = cx + dx * u;
    const y = cy + dy * u;
    const R = rad * u;
    ctx.moveTo(x + R, y);
    ctx.arc(x, y, R, 0, Math.PI * 2);
  }
  ctx.clip();
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
  const sh = ctx.createLinearGradient(minX, minY, maxX * 0.45 + cx * 0.55, maxY);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.55, 'rgba(240,224,226,0)');
  sh.addColorStop(1, 'rgba(212,182,188,0.34)');
  ctx.fillStyle = sh;
  ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
  ctx.restore();

  ctx.strokeStyle = WOOL_CURL;
  ctx.lineWidth = Math.max(1, u * 0.08);
  ctx.lineCap = 'round';
  for (const [dx, dy, rad] of curls) {
    const x = cx + dx * u;
    const y = cy + dy * u;
    const r0 = rad * u;
    ctx.beginPath();
    ctx.arc(x, y, r0, Math.PI * 0.95, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + r0 * 0.32, y + r0 * 0.22, r0 * 0.48, Math.PI * 1.05, Math.PI * 2.1);
    ctx.stroke();
  }
}

// 垂耳：奶油色外耳 + 粉色内耳
function ear(ctx: G, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = WOOL_EDGE;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.45, r * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  const og = ctx.createLinearGradient(0, -r * 0.25, 0, r * 0.25);
  og.addColorStop(0, '#FDF4EA');
  og.addColorStop(1, '#F5E3D4');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.43, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  const ig = ctx.createRadialGradient(0, r * 0.02, r * 0.02, 0, 0, r * 0.34);
  ig.addColorStop(0, '#F9B0BA');
  ig.addColorStop(0.75, '#FBC3CA');
  ig.addColorStop(1, '#FCD7DB');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.02, r * 0.3, r * 0.165, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 眼睛：大小克制，棕琥珀渐变眼珠 + 两点高光
function eye(ctx: G, ex: number, ey: number, rx: number, ry: number): void {
  ctx.fillStyle = EYE_DARK;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const ig = ctx.createRadialGradient(ex, ey + ry * 0.25, rx * 0.1, ex, ey, rx * 1.02);
  ig.addColorStop(0, '#B27C46');
  ig.addColorStop(0.55, '#87522D');
  ig.addColorStop(1, '#4E2D1A');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#24130B';
  ctx.beginPath();
  ctx.ellipse(ex, ey - ry * 0.02, rx * 0.5, ry * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼底一点暖反光
  ctx.fillStyle = 'rgba(255,214,170,0.30)';
  ctx.beginPath();
  ctx.ellipse(ex, ey + ry * 0.6, rx * 0.4, ry * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(ex - rx * 0.3, ey - ry * 0.32, rx * 0.34, ry * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + rx * 0.28, ey + ry * 0.34, rx * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

// 小粉鼻：圆润的倒三角
function nose(ctx: G, nx: number, ny: number, r: number): void {
  const nw = r * 0.24;
  const nh = r * 0.17;
  ctx.beginPath();
  ctx.moveTo(nx, ny + nh * 0.58);
  ctx.bezierCurveTo(nx - nw * 0.58, ny + nh * 0.22, nx - nw * 0.56, ny - nh * 0.52, nx - nw * 0.12, ny - nh * 0.5);
  ctx.quadraticCurveTo(nx, ny - nh * 0.56, nx + nw * 0.12, ny - nh * 0.5);
  ctx.bezierCurveTo(nx + nw * 0.56, ny - nh * 0.52, nx + nw * 0.58, ny + nh * 0.22, nx, ny + nh * 0.58);
  ctx.closePath();
  const ng = ctx.createLinearGradient(0, ny - nh * 0.5, 0, ny + nh * 0.58);
  ng.addColorStop(0, '#FBB9C1');
  ng.addColorStop(1, '#F0929F');
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.strokeStyle = '#DB7E8B';
  ctx.lineWidth = Math.max(1, r * 0.028);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(nx - nw * 0.16, ny - nh * 0.18, nw * 0.15, nh * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

const BODY_PUFFS: Puff[] = [
  [0, 0, 1.05],
  [-0.78, 0.15, 0.62], [0.78, 0.15, 0.62],
  [-0.42, 0.64, 0.56], [0.42, 0.64, 0.56],
];
const BODY_CURLS: Puff[] = [
  [-0.45, 0.3, 0.23], [0.42, 0.36, 0.21], [0, 0.64, 0.19],
];

// 羊毛帽：头顶一圈云朵毛 + 垂到脸颊两侧的卷毛 + 刘海（相对头心，单位 r）
const CROWN_PUFFS: Puff[] = [
  [0, -0.52, 0.46],
  [-0.52, -0.42, 0.4], [0.52, -0.42, 0.4],
  [-0.86, -0.04, 0.36], [0.86, -0.04, 0.36],
  [-0.3, -0.16, 0.36], [0.3, -0.16, 0.36],
  [-0.44, -0.44, 0.25], [0, -0.5, 0.27], [0.44, -0.44, 0.25],
  [-0.92, 0.44, 0.3], [0.92, 0.44, 0.3],
  [-0.86, 0.76, 0.24], [0.86, 0.76, 0.24],
];
const CROWN_CURLS: Puff[] = [
  [-0.44, -0.58, 0.15], [0.06, -0.78, 0.14], [0.5, -0.56, 0.15],
  [-0.74, -0.2, 0.13], [0.76, -0.22, 0.13],
  [-0.2, -0.34, 0.12], [0.26, -0.32, 0.12],
  [-0.88, 0.42, 0.12], [0.9, 0.44, 0.12],
];

// 侧脸羊毛（局部坐标：x 朝面向的方向，y 向下，单位 r）：后脑勺一大团，刘海往前盖住额头
const SIDE_PUFFS: Puff[] = [
  [0.1, -0.78, 0.42],
  [-0.45, -0.62, 0.5],
  [0.6, -0.5, 0.32],
  [-0.92, -0.25, 0.48],
  [-1.05, 0.3, 0.42],
  [-0.75, 0.7, 0.4],
  [-0.55, 0.05, 0.46],
];
const SIDE_CURLS: Puff[] = [
  [-0.38, -0.6, 0.15], [0.14, -0.72, 0.13], [-0.86, -0.28, 0.13],
  [-1.02, 0.22, 0.12], [-0.62, 0.22, 0.12], [-0.82, 0.66, 0.11],
];

const BACK_PUFFS: Puff[] = [
  [0, 0, 0.98],
  [-0.62, -0.52, 0.5], [0.62, -0.52, 0.5],
  [-0.86, 0.12, 0.46], [0.86, 0.12, 0.46],
  [-0.52, 0.72, 0.46], [0.52, 0.72, 0.46],
  [0, 0.9, 0.46], [0, -0.84, 0.5],
];
const BACK_CURLS: Puff[] = [
  [-0.4, -0.5, 0.16], [0.22, -0.62, 0.15], [-0.1, 0.1, 0.16],
  [0.5, -0.1, 0.14], [-0.56, 0.36, 0.14], [0.3, 0.5, 0.14], [0, 0.74, 0.12],
];

function drawLamb(ctx: G, cx: number, cy: number, s: number, dir: Dir, walk = 0, moving = false): void {
  const swing = moving ? Math.sin(walk * Math.PI) : 0;
  const bob = Math.abs(swing) * s * 0.028;
  const y = cy - bob;
  const r = s * 0.25;
  const hy = y - s * 0.14;
  const back = dir === 0;
  const facing = dir === 2 ? -1 : dir === 3 ? 1 : 0;
  const hx = cx + facing * r * 0.1;

  // 影子
  ctx.fillStyle = 'rgba(120,68,86,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * 0.275, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 小蹄子
  ctx.fillStyle = C.hoof;
  const fw = s * 0.085;
  const fh = s * 0.07;
  rr(ctx, cx - s * 0.125, y + s * 0.3 + swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();
  rr(ctx, cx + s * 0.04, y + s * 0.3 - swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();

  // 身体：小羊毛团
  const by = y + s * 0.155;
  woolCloud(ctx, cx - facing * s * 0.012, by, s * 0.15, BODY_PUFFS, BODY_CURLS);

  // 珊瑚红围巾 + 小尾巴（侧身时甩在身后）+ 金铃铛（侧身时偏向前方）
  rr(ctx, cx - s * 0.155, y + s * 0.08, s * 0.31, s * 0.07, s * 0.035);
  ctx.fillStyle = C.scarf;
  ctx.fill();
  const tailX = cx + (facing === 0 ? 1 : -facing) * s * 0.08;
  rr(ctx, tailX, y + s * 0.105 + swing * s * 0.022, s * 0.085, s * 0.13, s * 0.03);
  ctx.fillStyle = C.scarfDark;
  ctx.fill();
  {
    const bx = cx + (facing === 0 ? -0.005 : facing * 0.035) * s;
    const bcy = y + s * 0.152;
    const br = s * 0.042;
    const bg = ctx.createRadialGradient(bx - br * 0.3, bcy - br * 0.35, br * 0.1, bx, bcy, br * 1.05);
    bg.addColorStop(0, '#FFE9A8');
    bg.addColorStop(0.55, '#F6C14A');
    bg.addColorStop(1, '#D9951C');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, bcy, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B87A12';
    ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.stroke();
    ctx.strokeStyle = '#9A6410';
    ctx.lineWidth = Math.max(1, s * 0.014);
    ctx.beginPath();
    ctx.moveTo(bx - br * 0.5, bcy + br * 0.28);
    ctx.lineTo(bx + br * 0.5, bcy + br * 0.28);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.32, bcy - br * 0.34, br * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (back) {
    // 背影：两只耳朵 + 整个后脑勺都是卷卷的羊毛
    ear(ctx, hx - r * 1.12, hy + r * 0.42, r, -0.4);
    ear(ctx, hx + r * 1.12, hy + r * 0.42, r, 0.4);
    woolCloud(ctx, hx, hy, r, BACK_PUFFS, BACK_CURLS);
    return;
  }

  if (facing !== 0) {
    // 侧脸：整颗头（羊毛、垂耳、五官）都转到面向的一侧，用镜像坐标绘制
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(facing, 1);

    // 侧脸轮廓：脸蛋偏前，圆润的吻部
    const facePath = (): void => {
      ctx.beginPath();
      ctx.ellipse(r * 0.32, r * 0.22, r * 0.68, r * 0.74, 0, 0, Math.PI * 2);
    };
    const face = ctx.createLinearGradient(0, -r * 0.52, 0, r * 0.96);
    face.addColorStop(0, '#FFF8EE');
    face.addColorStop(1, '#F9E7D6');
    facePath();
    ctx.fillStyle = face;
    ctx.fill();

    // 羊毛：后脑勺一大团 + 往前盖住额头的刘海
    woolCloud(ctx, 0, 0, r, SIDE_PUFFS, SIDE_CURLS);

    // 垂耳：挂在头侧靠后，耳尖垂到围巾边
    ear(ctx, -0.9 * r, 0.68 * r, r * 0.86, -1.18);

    // 腮红：裁在脸里
    ctx.save();
    facePath();
    ctx.clip();
    {
      const bx = r * 0.08;
      const byy = r * 0.52;
      const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.3);
      bg.addColorStop(0, 'rgba(246,136,158,0.5)');
      bg.addColorStop(0.6, 'rgba(246,136,158,0.26)');
      bg.addColorStop(1, 'rgba(246,136,158,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, byy, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 眼睛 + 小眉毛
    const erx = r * 0.185;
    const ery = r * 0.215;
    const ex = r * 0.5;
    const ey = r * 0.2;
    eye(ctx, ex, ey, erx, ery);
    ctx.strokeStyle = BROW;
    ctx.lineWidth = Math.max(1, s * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - r * 0.11, ey - ery * 1.5);
    ctx.quadraticCurveTo(ex, ey - ery * 1.66, ex + r * 0.11, ey - ery * 1.5);
    ctx.stroke();

    // 小粉鼻贴在脸的最前端，微笑收在吻部
    const nx = r * 0.97;
    const ny = r * 0.42;
    nose(ctx, nx, ny, r);
    ctx.strokeStyle = MOUTH;
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.lineCap = 'round';
    const my = ny + r * 0.17;
    ctx.beginPath();
    ctx.moveTo(nx, ny + r * 0.095);
    ctx.lineTo(nx, my);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nx, my);
    ctx.quadraticCurveTo(nx - r * 0.05, my + r * 0.14, nx - r * 0.22, my - r * 0.005);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // 正面（dir=1）：两只垂耳 + 居中脸蛋 + 羊毛帽
  ear(ctx, hx - r * 1.12, hy + r * 0.42, r, -0.4);
  ear(ctx, hx + r * 1.12, hy + r * 0.42, r, 0.4);

  const fx = hx;
  const facePath = (): void => {
    ctx.beginPath();
    ctx.ellipse(fx, hy + r * 0.18, r * 0.86, r * 0.8, 0, 0, Math.PI * 2);
  };
  const face = ctx.createLinearGradient(0, hy - r * 0.55, 0, hy + r * 1.0);
  face.addColorStop(0, '#FFF8EE');
  face.addColorStop(1, '#F9E7D6');
  facePath();
  ctx.fillStyle = face;
  ctx.fill();

  // 羊毛帽
  woolCloud(ctx, fx, hy, r, CROWN_PUFFS, CROWN_CURLS);

  // 腮红：柔和的粉，裁在脸里不溢到羊毛上
  const blush = (bx: number, byy: number): void => {
    const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.32);
    bg.addColorStop(0, 'rgba(246,136,158,0.5)');
    bg.addColorStop(0.6, 'rgba(246,136,158,0.26)');
    bg.addColorStop(1, 'rgba(246,136,158,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, byy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  facePath();
  ctx.clip();
  blush(fx - r * 0.56, hy + r * 0.56);
  blush(fx + r * 0.56, hy + r * 0.56);
  ctx.restore();

  // 眼睛 + 淡淡的小眉毛
  const erx = r * 0.185;
  const ery = r * 0.215;
  const ey = hy + r * 0.3;
  const brow = (bx: number): void => {
    ctx.strokeStyle = BROW;
    ctx.lineWidth = Math.max(1, s * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.11, ey - ery * 1.5);
    ctx.quadraticCurveTo(bx, ey - ery * 1.66, bx + r * 0.11, ey - ery * 1.5);
    ctx.stroke();
  };
  eye(ctx, fx - r * 0.36, ey, erx, ery);
  eye(ctx, fx + r * 0.36, ey, erx, ery);
  brow(fx - r * 0.36);
  brow(fx + r * 0.36);

  // 小粉鼻 + 微笑
  const nx = fx;
  const ny = hy + r * 0.52;
  nose(ctx, nx, ny, r);
  ctx.strokeStyle = MOUTH;
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.lineCap = 'round';
  const my = ny + r * 0.17;
  const mw = r * 0.19;
  ctx.beginPath();
  ctx.moveTo(nx, ny + r * 0.095);
  ctx.lineTo(nx, my);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(nx, my);
  ctx.quadraticCurveTo(nx - mw * 0.45, my + r * 0.13, nx - mw, my + r * 0.015);
  ctx.moveTo(nx, my);
  ctx.quadraticCurveTo(nx + mw * 0.45, my + r * 0.13, nx + mw, my + r * 0.015);
  ctx.stroke();
}

// ============ 预览图排版 ============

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

function drawMock(g: G, ox: number, oy: number, cell: number): void {
  const spr = new Sprites(cell, K, mk);
  const pad = Math.ceil(cell * 0.3);
  const lift = Math.round(cell * 0.1);
  const L = ['#######', '#     #', '# $ . #', '#  @$ #', '# *   #', '#######'];
  const rows = L.length;
  const cols = L[0].length;

  const m = cell * 0.2;
  g.save();
  g.shadowColor = C.shadow;
  g.shadowBlur = 20;
  g.shadowOffsetY = 9;
  rr(g, ox - m, oy - m, cols * cell + m * 2, rows * cell + m * 2, cell * 0.3);
  g.fillStyle = C.plinth;
  g.fill();
  g.restore();

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (L[y][x] === '#') continue;
      g.drawImage((x + y) % 2 === 0 ? spr.floorA : spr.floorB, ox + x * cell, oy + y * cell, cell, cell);
    }
  }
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
        const img = ch === '*' ? spr.crateOk : spr.crate;
        items.push({
          y,
          draw: () => g.drawImage(img, ox + x * cell - pad / 2, oy + y * cell - pad / 2 - lift, cell + pad, cell + pad),
        });
      } else if (ch === '@') {
        items.push({ y, draw: () => drawLamb(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 1.15, 1) });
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

  txt(g, '小羊 · 软萌喜庆版 效果预览', 40, 44, 27, C.ink, 700);
  txt(g, '保留现在这只小羊的干净轮廓，眼睛只放大一点点并换成棕琥珀渐变眼珠，羊毛加柔和明暗、围巾加金铃铛；左右侧脸整颗头转过去：后脑勺一团羊毛、刘海盖额头、只露一只眼和一只垂耳', 40, 80, 13.5, C.inkSoft);

  const cardY = 108;
  const cardH = 420;
  const cardW = 357;
  const xs = [40, 421, 802];

  card(g, xs[0], cardY, cardW, cardH);
  tag(g, '现在', xs[0] + 18, cardY + 16, '#F3E6EC', C.inkSoft);
  drawNow(g, xs[0] + cardW / 2, cardY + 222, 215, 1);
  txt(g, '圆脸 + 小眼睛 + 小微笑', xs[0] + cardW / 2, cardY + 352, 15, C.ink, 700, 'center');
  txt(g, '毛绒身体偏大，表情偏“乖”', xs[0] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  card(g, xs[1], cardY, cardW, cardH);
  tag(g, '软萌喜庆版', xs[1] + 18, cardY + 16, C.accentSoft, C.accentDark);
  drawLamb(g, xs[1] + cardW / 2, cardY + 222, 215, 1);
  txt(g, '棕眼珠 + 粉鼻 + 软腮红 + 卷毛', xs[1] + cardW / 2, cardY + 352, 15, C.ink, 700, 'center');
  txt(g, '羊毛有明暗体积感，红围巾 + 金铃铛', xs[1] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  card(g, xs[2], cardY, cardW, cardH);
  tag(g, '软萌版 · 四方向', xs[2] + 18, cardY + 16, C.accentSoft, C.accentDark);
  const dirs: { d: Dir; label: string }[] = [
    { d: 0, label: '上（背影）' },
    { d: 1, label: '下（正面）' },
    { d: 2, label: '左' },
    { d: 3, label: '右' },
  ];
  const gx = xs[2] + cardW / 2;
  dirs.forEach((it, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = gx + (col === 0 ? -78 : 78);
    const cy = cardY + 132 + row * 128;
    drawLamb(g, cx, cy, 86, it.d);
    txt(g, it.label, cx, cy + 54, 12, C.inkSoft, 400, 'center');
  });
  txt(g, '走路时小蹄子交替、身体轻轻一颠', gx, cardY + 356, 12.5, C.ink, 700, 'center');
  txt(g, '侧脸整颗头转向侧面，只露一只眼、一只垂耳', gx, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  txt(g, '放进关卡里的样子（游戏内实际大小）', 40, 566, 17, C.ink, 700);
  drawMock(g, 439, 590, 46);

  const bullets: [string, string][] = [
    ['眼睛', '只比现在大一圈，棕琥珀渐变眼珠 + 两点高光'],
    ['脸', '奶油色脸蛋、小粉鼻、小微笑、柔和渐变腮红'],
    ['羊毛', '整体柔光渐变有蓬松体积，卷毛点到为止'],
    ['喜庆元素', '红围巾 + 金铃铛，耳朵垂下来露出粉内耳'],
  ];
  bullets.forEach(([k, v], i) => {
    const y = 606 + i * 46;
    g.fillStyle = C.accent;
    g.beginPath();
    g.arc(46, y, 3.5, 0, Math.PI * 2);
    g.fill();
    txt(g, k, 60, y, 14.5, C.ink, 700);
    txt(g, v, 60, y + 20, 12.5, C.inkSoft);
  });

  const nx = 826;
  const ny = 594;
  const nw = 334;
  const nh = 262;
  card(g, nx, ny, nw, nh);
  txt(g, '改动说明', nx + 22, ny + 32, 15, C.ink, 700);
  const notes = [
    '· 只改 src/render/player.ts 里的 drawPlayer()',
    '· 仍按格子尺寸缩放，四方向、走路摆动都保留',
    '· 纯 Canvas 2D 绘制，不新增图片资源',
    '· 配色沿用 pal.ts：白毛、珊瑚红围巾、金色',
    '· 确认后替换并重打 game.js，再截真实关卡复核',
  ];
  notes.forEach((s, i) => txt(g, s, nx + 22, ny + 68 + i * 34, 13, C.inkSoft));

  txt(g, '确认方向后就把 drawPlayer() 换进项目，重新构建并截真实关卡图复核', 40, 878, 12, C.inkFaint);
}

main();
