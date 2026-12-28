// 小羊呆萌版 · 效果预览图（开发用一次性脚本，不属于游戏包）
// 左边用游戏里现在的小羊绘制，右边是新设计的呆萌版；底部用真实的地板 / 墙 / 新木箱拼一小块关卡看实际大小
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

// ============ 呆萌版小羊 ============
type Puff = [number, number, number]; // 相对中心的偏移（按 s 计）与半径

function puffs(ctx: G, cx: number, cy: number, s: number, list: Puff[], fill: string, edge: string): void {
  ctx.fillStyle = edge;
  for (const [dx, dy, r] of list) {
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy + dy * s, r * s + s * 0.014, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  for (const [dx, dy, r] of list) {
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function curl(ctx: G, x: number, y: number, r: number): void {
  ctx.strokeStyle = C.woolCurl;
  ctx.lineWidth = Math.max(1, r * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.95);
  ctx.stroke();
}

// 耷拉的小耳朵：比原来更垂、更圆
function ear(ctx: G, x: number, y: number, s: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = C.woolEdge;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.09, s * 0.056, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.face;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.076, s * 0.044, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.blush;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.006, s * 0.042, s * 0.022, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 头顶一撮卷卷的呆毛：先用描边色画粗的，再叠一层毛色
function tuft(ctx: G, x: number, y: number, s: number): void {
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - s * 0.02, y - s * 0.11, x + s * 0.095, y - s * 0.135, x + s * 0.088, y - s * 0.052);
    ctx.bezierCurveTo(x + s * 0.085, y - s * 0.02, x + s * 0.045, y - s * 0.012, x + s * 0.04, y - s * 0.04);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.woolEdge;
  ctx.lineWidth = s * 0.052;
  path();
  ctx.stroke();
  ctx.strokeStyle = C.wool;
  ctx.lineWidth = s * 0.03;
  path();
  ctx.stroke();
}

const BODY: Puff[] = [
  [0, 0, 0.185],
  [-0.15, 0.02, 0.115], [0.15, 0.02, 0.115],
  [-0.09, 0.10, 0.115], [0.09, 0.10, 0.115],
  [0, -0.08, 0.14],
];

const HEAD_FLUFF: Puff[] = [
  [-0.125, -0.155, 0.085], [0, -0.19, 0.095], [0.125, -0.155, 0.085],
];

const FRINGE: Puff[] = [
  [-0.115, -0.105, 0.072], [0, -0.135, 0.082], [0.115, -0.105, 0.072],
];

function drawDerp(ctx: G, cx: number, cy: number, s: number, dir: Dir, walk = 0, moving = false): void {
  const swing = moving ? Math.sin(walk * Math.PI) : 0;
  const bob = Math.abs(swing) * s * 0.03;
  const y = cy - bob;

  // 影子
  ctx.fillStyle = 'rgba(120,68,86,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.355, s * 0.265, s * 0.078, 0, 0, Math.PI * 2);
  ctx.fill();

  // 两只小短腿，走路时一前一后
  ctx.fillStyle = C.hoof;
  const fw = s * 0.085;
  const fh = s * 0.07;
  rr(ctx, cx - s * 0.125, y + s * 0.305 + swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();
  rr(ctx, cx + s * 0.04, y + s * 0.305 - swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();

  // 糯米团一样的身体
  const by = y + s * 0.13;
  puffs(ctx, cx, by, s, BODY, C.wool, C.woolEdge);
  curl(ctx, cx - s * 0.115, by + s * 0.085, s * 0.034);
  curl(ctx, cx + s * 0.115, by + s * 0.075, s * 0.034);
  curl(ctx, cx, by + s * 0.145, s * 0.031);

  // 珊瑚红围巾 + 飘起来的小尾巴
  rr(ctx, cx - s * 0.155, y + s * 0.055, s * 0.31, s * 0.072, s * 0.034);
  ctx.fillStyle = C.scarf;
  ctx.fill();
  rr(ctx, cx + s * 0.085, y + s * 0.085 + swing * s * 0.022, s * 0.09, s * 0.14, s * 0.034);
  ctx.fillStyle = C.scarfDark;
  ctx.fill();

  // 大头
  const r = s * 0.22;
  const hy = y - s * 0.15;
  const hx = cx + (dir === 2 ? -r * 0.16 : dir === 3 ? r * 0.16 : 0);
  const back = dir === 0;

  // 耷拉的耳朵
  ear(ctx, hx - r * 1.0, hy + r * 0.3, s, -0.85);
  ear(ctx, hx + r * 1.0, hy + r * 0.3, s, 0.85);

  // 头顶一圈毛绒绒的云朵边
  puffs(ctx, hx, hy, s, HEAD_FLUFF, C.wool, C.woolEdge);
  // 圆脑袋
  ctx.fillStyle = C.woolEdge;
  ctx.beginPath();
  ctx.arc(hx, hy, r * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.wool;
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fill();

  if (back) {
    // 背对镜头：圆圆的后脑勺 + 卷毛
    puffs(ctx, hx, hy, s, [
      [-0.115, 0.02, 0.105], [0.115, 0.02, 0.105],
      [-0.07, 0.12, 0.105], [0.07, 0.12, 0.105], [0, 0.04, 0.135],
    ], C.wool, C.woolEdge);
    curl(ctx, hx - s * 0.065, hy + s * 0.02, s * 0.04);
    curl(ctx, hx + s * 0.07, hy + s * 0.09, s * 0.04);
    curl(ctx, hx - s * 0.02, hy + s * 0.12, s * 0.034);
  } else {
    const fx = hx + (dir === 2 ? -r * 0.15 : dir === 3 ? r * 0.15 : 0);
    // 米白脸蛋
    ctx.fillStyle = C.face;
    ctx.beginPath();
    ctx.ellipse(fx, hy + r * 0.17, r * 0.88, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 黑豆大眼 + 两处高光
    const er = s * 0.058;
    const eyes = dir === 1 ? [fx - r * 0.45, fx + r * 0.45] : [fx + (dir === 2 ? -r * 0.32 : r * 0.32)];
    for (const ex of eyes) {
      const ey = hy + r * 0.13;
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - er * 0.3, ey - er * 0.32, er * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + er * 0.34, ey + er * 0.36, er * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 粉腮红
    const cheeks = dir === 1 ? [fx - r * 0.64, fx + r * 0.64] : [fx + (dir === 2 ? -r * 0.58 : r * 0.58)];
    ctx.fillStyle = C.blush;
    for (const bx of cheeks) {
      ctx.beginPath();
      ctx.ellipse(bx, hy + r * 0.44, s * 0.058, s * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ω 小嘴
    ctx.strokeStyle = C.inkSoft;
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.lineCap = 'round';
    const my = hy + r * 0.52;
    if (dir === 1) {
      const mr = r * 0.17;
      ctx.beginPath();
      ctx.arc(fx - mr, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx + mr, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
    } else {
      const mx = fx + (dir === 2 ? -r * 0.2 : r * 0.2);
      const mr = r * 0.13;
      ctx.beginPath();
      ctx.arc(mx - mr * 0.6, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + mr * 0.6, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
    }

    // 额前卷毛刘海
    puffs(ctx, hx, hy, s, FRINGE, C.wool, C.woolEdge);
  }

  // 头顶的呆毛
  tuft(ctx, hx + s * 0.01, hy - r * 1.0, s);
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

// 真实地板 / 墙 / 纹理木箱 + 呆萌小羊，拼一小块关卡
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
        items.push({ y, draw: () => drawDerp(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 1.15, 1) });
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

  txt(g, '小羊呆萌版 · 效果预览', 40, 44, 27, C.ink, 700);
  txt(g, '头更大更圆、黑豆大眼配 ω 小嘴、头顶一撮呆毛、耳朵耷拉下来，身体缩成糯米团；围巾、腮红、配色和四方向行走都保留', 40, 80, 13.5, C.inkSoft);

  const cardY = 108;
  const cardH = 420;
  const cardW = 357;
  const xs = [40, 421, 802];

  // 卡 1：现在
  card(g, xs[0], cardY, cardW, cardH);
  tag(g, '现在', xs[0] + 18, cardY + 16, '#F3E6EC', C.inkSoft);
  drawNow(g, xs[0] + cardW / 2, cardY + 226, 215, 1);
  txt(g, '圆脸 + 小眼睛 + 小微笑', xs[0] + cardW / 2, cardY + 352, 15, C.ink, 700, 'center');
  txt(g, '毛绒身体偏大，表情偏“乖”', xs[0] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  // 卡 2：呆萌版
  card(g, xs[1], cardY, cardW, cardH);
  tag(g, '呆萌版', xs[1] + 18, cardY + 16, C.accentSoft, C.accentDark);
  drawDerp(g, xs[1] + cardW / 2, cardY + 226, 215, 1);
  txt(g, '大头 + 黑豆大眼 + ω 小嘴 + 呆毛', xs[1] + cardW / 2, cardY + 352, 15, C.ink, 700, 'center');
  txt(g, '身体缩成糯米团，耳朵耷拉，腮红更大', xs[1] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  // 卡 3：四方向 + 行走
  card(g, xs[2], cardY, cardW, cardH);
  tag(g, '呆萌版 · 四方向', xs[2] + 18, cardY + 16, C.accentSoft, C.accentDark);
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
    drawDerp(g, cx, cy, 86, it.d);
    txt(g, it.label, cx, cy + 52, 12, C.inkSoft, 400, 'center');
  });
  txt(g, '走路时小短腿交替、身体轻轻一颠', gx, cardY + 356, 12.5, C.ink, 700, 'center');
  txt(g, '围巾小尾巴跟着摆动', gx, cardY + 378, 12.5, C.inkSoft, 400, 'center');

  // 底部：实际关卡
  txt(g, '放进关卡里的样子（游戏内实际大小）', 40, 566, 17, C.ink, 700);
  drawMock(g, 439, 590, 46);

  // 左侧说明
  const bullets: [string, string][] = [
    ['头身比', '头半径加大一圈，身体缩成糯米团，更“幼”'],
    ['眼睛', '黑豆大眼 + 一大一小两处高光，眼距拉宽显呆'],
    ['嘴巴', '小小的 ω 嘴，取代原来的单弧微笑'],
    ['呆毛和耳朵', '头顶一撮卷毛，耳朵向外耷拉，腮红加大'],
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

  // 右侧说明卡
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
    '· 配色沿用 pal.ts：白毛、米白脸、珊瑚红围巾',
    '· 确认后替换并重打 game.js，再截真实关卡复核',
  ];
  notes.forEach((s, i) => txt(g, s, nx + 22, ny + 68 + i * 34, 13, C.inkSoft));

  txt(g, '确认方向后就把 drawPlayer() 换进项目，重新构建并截真实关卡图复核', 40, 878, 12, C.inkFaint);
}

main();
