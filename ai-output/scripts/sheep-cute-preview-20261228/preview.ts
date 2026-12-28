// 小羊喜庆萌版 · 效果预览图（开发用一次性脚本，不属于游戏包）
// 参考：圆滚滚的奶油色小羊，大而有神的棕眼睛 + 睫毛、粉鼻子、红扑扑的腮红、卷卷的羊毛刘海、垂耳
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

// ============ 现在的小羊：直接调用项目里的 drawPlayer ============
function drawNow(g: G, cx: number, cy: number, s: number, dir: Dir): void {
  drawPlayer(g, cx, cy, s, dir, 0, false);
}

// ============ 喜庆萌版小羊 ============
const WOOL = '#FFFDF9';
const WOOL_EDGE = '#EADBE1';
const WOOL_CURL = '#E8D8DF';
const FACE_TOP = '#FDF4E8';
const FACE_BOTTOM = '#F8E6D5';
const BROW = '#C99B72';
const EYE_DARK = '#452718';
const MOUTH = '#B56A5C';

// 一团羊毛：先用略大的描边色画底，再叠白色本体，最后点几笔卷毛
function woolCloud(ctx: G, cx: number, cy: number, u: number, list: [number, number, number][], curls: [number, number, number][]): void {
  const edge = u * 0.07;
  ctx.fillStyle = WOOL_EDGE;
  for (const [dx, dy, rad] of list) {
    ctx.beginPath();
    ctx.arc(cx + dx * u, cy + dy * u, rad * u + edge, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = WOOL;
  for (const [dx, dy, rad] of list) {
    ctx.beginPath();
    ctx.arc(cx + dx * u, cy + dy * u, rad * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = WOOL_CURL;
  ctx.lineWidth = Math.max(1, u * 0.085);
  ctx.lineCap = 'round';
  for (const [dx, dy, rad] of curls) {
    const x = cx + dx * u;
    const y = cy + dy * u;
    const rr0 = rad * u;
    ctx.beginPath();
    ctx.arc(x, y, rr0, Math.PI * 0.95, Math.PI * 1.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + rr0 * 0.35, y + rr0 * 0.25, rr0 * 0.5, Math.PI * 1.05, Math.PI * 2.15);
    ctx.stroke();
  }
}

// 垂下来的大耳朵：奶油色外耳 + 粉色内耳
function ear(ctx: G, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = WOOL_EDGE;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.47, r * 0.29, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F8EBDD';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.45, r * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  const ig = ctx.createRadialGradient(0, r * 0.02, r * 0.03, 0, 0, r * 0.34);
  ig.addColorStop(0, '#F9A9B4');
  ig.addColorStop(0.7, '#F9BCC4');
  ig.addColorStop(1, '#FBD3D8');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.02, r * 0.32, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 一只水汪汪的棕眼睛：深棕眼眶 + 琥珀渐变虹膜 + 瞳孔 + 两处高光 + 外眼角睫毛
function eye(ctx: G, ex: number, ey: number, rx: number, ry: number, side: number, s: number): void {
  ctx.fillStyle = EYE_DARK;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const ig = ctx.createRadialGradient(ex, ey + ry * 0.28, rx * 0.12, ex, ey, rx * 1.05);
  ig.addColorStop(0, '#B67F48');
  ig.addColorStop(0.5, '#8B5630');
  ig.addColorStop(1, '#51301C');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx * 0.87, ry * 0.87, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#24130B';
  ctx.beginPath();
  ctx.ellipse(ex, ey - ry * 0.02, rx * 0.5, ry * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼底一点暖色反光
  ctx.fillStyle = 'rgba(255,214,170,0.32)';
  ctx.beginPath();
  ctx.ellipse(ex, ey + ry * 0.62, rx * 0.42, ry * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // 高光
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(ex - rx * 0.30, ey - ry * 0.34, rx * 0.33, ry * 0.29, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + rx * 0.30, ey + ry * 0.36, rx * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // 睫毛：外眼角两根
  ctx.strokeStyle = EYE_DARK;
  ctx.lineWidth = Math.max(1, s * 0.016);
  ctx.lineCap = 'round';
  const ox = ex + side * rx * 0.82;
  const oy = ey - ry * 0.42;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + side * rx * 0.34, oy - ry * 0.2);
  ctx.moveTo(ox + side * rx * 0.02, oy + ry * 0.3);
  ctx.lineTo(ox + side * rx * 0.38, oy + ry * 0.26);
  ctx.stroke();
}

// 小粉鼻子：圆润的倒三角
function nose(ctx: G, nx: number, ny: number, r: number): void {
  const nw = r * 0.3;
  const nh = r * 0.21;
  ctx.beginPath();
  ctx.moveTo(nx, ny + nh * 0.58);
  ctx.bezierCurveTo(nx - nw * 0.58, ny + nh * 0.22, nx - nw * 0.56, ny - nh * 0.52, nx - nw * 0.12, ny - nh * 0.5);
  ctx.quadraticCurveTo(nx, ny - nh * 0.56, nx + nw * 0.12, ny - nh * 0.5);
  ctx.bezierCurveTo(nx + nw * 0.56, ny - nh * 0.52, nx + nw * 0.58, ny + nh * 0.22, nx, ny + nh * 0.58);
  ctx.closePath();
  const ng = ctx.createLinearGradient(0, ny - nh * 0.5, 0, ny + nh * 0.58);
  ng.addColorStop(0, '#FBB7BF');
  ng.addColorStop(1, '#F08D9B');
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.strokeStyle = '#D97583';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(nx - nw * 0.18, ny - nh * 0.2, nw * 0.15, nh * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

const BODY_PUFFS: [number, number, number][] = [
  [0, 0, 1.05],
  [-0.78, 0.15, 0.62], [0.78, 0.15, 0.62],
  [-0.42, 0.64, 0.56], [0.42, 0.64, 0.56],
];
const BODY_CURLS: [number, number, number][] = [
  [-0.45, 0.28, 0.24], [0.42, 0.34, 0.22], [0, 0.62, 0.2],
];

// 刘海 + 头顶 + 两侧的羊毛帽（以 r 为单位，相对头心）
const CROWN_PUFFS: [number, number, number][] = [
  [0, -0.52, 0.46],
  [-0.52, -0.42, 0.4], [0.52, -0.42, 0.4],
  [-0.86, -0.04, 0.36], [0.86, -0.04, 0.36],
  [-0.3, -0.16, 0.36], [0.3, -0.16, 0.36],
  [-0.44, -0.44, 0.25], [0, -0.5, 0.27], [0.44, -0.44, 0.25],
  [-0.92, 0.44, 0.3], [0.92, 0.44, 0.3],
  [-0.86, 0.76, 0.24], [0.86, 0.76, 0.24],
];
const CROWN_CURLS: [number, number, number][] = [
  [-0.44, -0.56, 0.15], [0.06, -0.76, 0.14], [0.5, -0.54, 0.15],
  [-0.74, -0.2, 0.13], [0.76, -0.22, 0.13],
  [-0.22, -0.34, 0.12], [0.26, -0.32, 0.12],
  [-0.88, 0.42, 0.12], [0.9, 0.44, 0.12],
];

const BACK_PUFFS: [number, number, number][] = [
  [0, 0, 0.98],
  [-0.62, -0.52, 0.5], [0.62, -0.52, 0.5],
  [-0.86, 0.12, 0.46], [0.86, 0.12, 0.46],
  [-0.52, 0.72, 0.46], [0.52, 0.72, 0.46],
  [0, 0.9, 0.46], [0, -0.84, 0.5],
];
const BACK_CURLS: [number, number, number][] = [
  [-0.4, -0.5, 0.16], [0.22, -0.62, 0.15], [-0.1, 0.1, 0.16],
  [0.5, -0.1, 0.14], [-0.56, 0.36, 0.14], [0.3, 0.5, 0.14], [0, 0.74, 0.12],
];

function drawLamb(ctx: G, cx: number, cy: number, s: number, dir: Dir, walk = 0, moving = false): void {
  const swing = moving ? Math.sin(walk * Math.PI) : 0;
  const bob = Math.abs(swing) * s * 0.028;
  const y = cy - bob;
  const r = s * 0.25;
  const hy = y - s * 0.15;
  const hx = cx + (dir === 2 ? -r * 0.15 : dir === 3 ? r * 0.15 : 0);
  const back = dir === 0;
  const facing = dir === 2 ? -1 : dir === 3 ? 1 : 0;

  // 影子
  ctx.fillStyle = 'rgba(120,68,86,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * 0.275, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 小蹄子，走路时一前一后
  ctx.fillStyle = C.hoof;
  const fw = s * 0.085;
  const fh = s * 0.07;
  rr(ctx, cx - s * 0.125, y + s * 0.3 + swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();
  rr(ctx, cx + s * 0.04, y + s * 0.3 - swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();

  // 小羊毛团身体
  const by = y + s * 0.155;
  woolCloud(ctx, cx, by, s * 0.15, BODY_PUFFS, BODY_CURLS);

  // 珊瑚红围巾 + 小尾巴 + 金铃铛
  rr(ctx, cx - s * 0.155, y + s * 0.075, s * 0.31, s * 0.07, s * 0.035);
  ctx.fillStyle = C.scarf;
  ctx.fill();
  rr(ctx, cx + s * 0.08, y + s * 0.1 + swing * s * 0.022, s * 0.085, s * 0.13, s * 0.03);
  ctx.fillStyle = C.scarfDark;
  ctx.fill();
  {
    const bx = cx - s * 0.005;
    const bcy = y + s * 0.148;
    const br = s * 0.043;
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

  // 垂耳（在脸和羊毛后面）
  ear(ctx, hx - r * 1.2, hy + r * 0.36, r, -0.32);
  ear(ctx, hx + r * 1.2, hy + r * 0.36, r, 0.32);

  if (back) {
    // 背影：整个后脑勺都是卷卷的羊毛
    woolCloud(ctx, hx, hy, r, BACK_PUFFS, BACK_CURLS);
    return;
  }

  // 脸蛋
  const fx = hx + (facing * r * 0.13);
  const face = ctx.createLinearGradient(0, hy - r * 0.7, 0, hy + r * 1.05);
  face.addColorStop(0, FACE_TOP);
  face.addColorStop(1, FACE_BOTTOM);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(fx, hy + r * 0.17, r * 0.92, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // 羊毛帽：头顶蓬松的云朵 + 两侧垂到脸颊的卷毛
  woolCloud(ctx, fx, hy, r, CROWN_PUFFS, CROWN_CURLS);

  // 腮红：大团柔和的粉
  const blush = (bx: number, byy: number): void => {
    const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.38);
    bg.addColorStop(0, 'rgba(247,132,156,0.62)');
    bg.addColorStop(0.6, 'rgba(247,132,156,0.32)');
    bg.addColorStop(1, 'rgba(247,132,156,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, byy, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
  };
  if (facing === 0) {
    blush(fx - r * 0.68, hy + r * 0.56);
    blush(fx + r * 0.68, hy + r * 0.56);
  } else {
    blush(fx - facing * r * 0.45, hy + r * 0.56);
  }

  // 眼睛 + 眉毛
  const erx = r * 0.265;
  const ery = r * 0.31;
  const ey = hy + r * 0.25;
  if (facing === 0) {
    eye(ctx, fx - r * 0.46, ey, erx, ery, -1, s);
    eye(ctx, fx + r * 0.46, ey, erx, ery, 1, s);
  } else {
    eye(ctx, fx + facing * r * 0.1, ey, erx * 0.92, ery, facing, s);
  }
  ctx.strokeStyle = BROW;
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.lineCap = 'round';
  const brow = (bx: number, tilt: number): void => {
    ctx.beginPath();
    ctx.moveTo(bx - r * 0.16, ey - ery * 1.42 - tilt);
    ctx.quadraticCurveTo(bx, ey - ery * 1.62 - tilt, bx + r * 0.16, ey - ery * 1.42 + tilt);
    ctx.stroke();
  };
  if (facing === 0) {
    brow(fx - r * 0.46, r * 0.02);
    brow(fx + r * 0.46, -r * 0.02);
  } else {
    brow(fx + facing * r * 0.1, 0);
  }

  // 鼻子 + 微笑
  const nx = fx + facing * r * 0.3;
  const ny = hy + r * 0.45;
  nose(ctx, nx, ny, r);
  ctx.strokeStyle = MOUTH;
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.lineCap = 'round';
  const my = ny + r * 0.21;
  const mw = facing === 0 ? r * 0.3 : r * 0.22;
  ctx.beginPath();
  ctx.moveTo(nx, ny + r * 0.115);
  ctx.lineTo(nx, my);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(nx, my);
  ctx.quadraticCurveTo(nx - mw * 0.43, my + r * 0.15, nx - mw, my + r * 0.02);
  ctx.moveTo(nx, my);
  ctx.quadraticCurveTo(nx + mw * 0.43, my + r * 0.15, nx + mw, my + r * 0.02);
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

  txt(g, '小羊喜庆萌版 · 效果预览', 40, 44, 27, C.ink, 700);
  txt(g, '照参考图来的：卷卷的奶油色羊毛刘海、水汪汪的棕眼睛带睫毛、粉鼻子和小微笑、红扑扑的腮红、垂耳，围巾上加了颗小金铃铛', 40, 80, 13.5, C.inkSoft);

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
  tag(g, '喜庆萌版', xs[1] + 18, cardY + 16, C.accentSoft, C.accentDark);
  drawLamb(g, xs[1] + cardW / 2, cardY + 222, 215, 1);
  txt(g, '大棕眼 + 睫毛 + 粉鼻子 + 卷毛刘海', xs[1] + cardW / 2, cardY + 352, 15, C.ink, 700, 'center');
  txt(g, '红围巾 + 金铃铛，脸颊红扑扑', xs[1] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  card(g, xs[2], cardY, cardW, cardH);
  tag(g, '喜庆萌版 · 四方向', xs[2] + 18, cardY + 16, C.accentSoft, C.accentDark);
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
  txt(g, '围巾尾巴和金铃铛跟着晃动', gx, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  txt(g, '放进关卡里的样子（游戏内实际大小）', 40, 566, 17, C.ink, 700);
  drawMock(g, 439, 590, 46);

  const bullets: [string, string][] = [
    ['眼睛', '棕琥珀渐变虹膜 + 大小两处高光 + 外眼角睫毛'],
    ['脸', '奶油色脸蛋、粉鼻子、小微笑、大团渐变腮红'],
    ['羊毛', '头顶和两侧一圈卷卷的云朵毛，刘海垂到眉毛上方'],
    ['喜庆元素', '珊瑚红围巾 + 金铃铛，耳朵垂下来露出粉内耳'],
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
