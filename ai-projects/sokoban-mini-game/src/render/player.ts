// 小搬运工：软萌喜庆版小羊——奶油白卷毛、奶油脸蛋、棕琥珀眼珠、小粉鼻、柔和腮红、珊瑚红围巾 + 金铃铛
// 正面两只垂耳；左右侧脸整颗头转向侧面（后脑勺一团羊毛 + 刘海 + 只露一只眼一只垂耳）
// 走路时小蹄子交替、身体轻颠；站立不动时整只羊绕脚底左右轻摇，脑袋反向轻晃

import { Dir } from '../core/level';
import { Ctx, rr } from './gfx';
import { C } from './pal';

const P = C.lamb;

type Puff = [number, number, number]; // 相对中心的偏移与半径（单位由调用方定）

// 一团羊毛：描边色打底 + 整体裁剪后叠一层左上亮、右下暖灰的柔和渐变，再点几笔卷毛
function woolCloud(ctx: Ctx, cx: number, cy: number, u: number, list: Puff[], curls: Puff[]): void {
  const edge = u * 0.065;
  let minX = 1e9;
  let minY = 1e9;
  let maxX = -1e9;
  let maxY = -1e9;

  ctx.fillStyle = P.woolEdge;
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
  ctx.fillStyle = P.wool;
  ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
  const sh = ctx.createLinearGradient(minX, minY, maxX * 0.45 + cx * 0.55, maxY);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.55, 'rgba(240,224,226,0)');
  sh.addColorStop(1, P.woolShade);
  ctx.fillStyle = sh;
  ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
  ctx.restore();

  ctx.strokeStyle = P.woolCurl;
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
function ear(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = P.woolEdge;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.45, r * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  const og = ctx.createLinearGradient(0, -r * 0.25, 0, r * 0.25);
  og.addColorStop(0, P.earOuterTop);
  og.addColorStop(1, P.earOuterBottom);
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.43, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  const ig = ctx.createRadialGradient(0, r * 0.02, r * 0.02, 0, 0, r * 0.34);
  ig.addColorStop(0, P.earInner);
  ig.addColorStop(0.75, P.earInnerMid);
  ig.addColorStop(1, P.earInnerLow);
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.02, r * 0.3, r * 0.165, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 眼睛：大小克制，棕琥珀渐变眼珠 + 两点高光
function eye(ctx: Ctx, ex: number, ey: number, rx: number, ry: number): void {
  ctx.fillStyle = P.eyeDark;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const ig = ctx.createRadialGradient(ex, ey + ry * 0.25, rx * 0.1, ex, ey, rx * 1.02);
  ig.addColorStop(0, P.eyeGlow);
  ig.addColorStop(0.55, P.eyeMid);
  ig.addColorStop(1, P.eyeRim);
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = P.eyeCore;
  ctx.beginPath();
  ctx.ellipse(ex, ey - ry * 0.02, rx * 0.5, ry * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼底一点暖反光
  ctx.fillStyle = P.eyeWarm;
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
function nose(ctx: Ctx, nx: number, ny: number, r: number): void {
  const nw = r * 0.24;
  const nh = r * 0.17;
  ctx.beginPath();
  ctx.moveTo(nx, ny + nh * 0.58);
  ctx.bezierCurveTo(nx - nw * 0.58, ny + nh * 0.22, nx - nw * 0.56, ny - nh * 0.52, nx - nw * 0.12, ny - nh * 0.5);
  ctx.quadraticCurveTo(nx, ny - nh * 0.56, nx + nw * 0.12, ny - nh * 0.5);
  ctx.bezierCurveTo(nx + nw * 0.56, ny - nh * 0.52, nx + nw * 0.58, ny + nh * 0.22, nx, ny + nh * 0.58);
  ctx.closePath();
  const ng = ctx.createLinearGradient(0, ny - nh * 0.5, 0, ny + nh * 0.58);
  ng.addColorStop(0, P.noseTop);
  ng.addColorStop(1, P.noseBottom);
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.strokeStyle = P.noseLine;
  ctx.lineWidth = Math.max(1, r * 0.028);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(nx - nw * 0.16, ny - nh * 0.18, nw * 0.15, nh * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

// 身体：小羊毛团
const BODY_PUFFS: Puff[] = [
  [0, 0, 1.05],
  [-0.78, 0.15, 0.62], [0.78, 0.15, 0.62],
  [-0.42, 0.64, 0.56], [0.42, 0.64, 0.56],
];
const BODY_CURLS: Puff[] = [
  [-0.45, 0.3, 0.23], [0.42, 0.36, 0.21], [0, 0.64, 0.19],
];

// 正面羊毛帽：头顶一圈云朵毛 + 垂到脸颊两侧的卷毛 + 刘海（相对头心，单位 r）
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

// 背影：整个后脑勺都是卷卷的羊毛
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

// 头：按朝向画 背影 / 侧脸 / 正面（hx, hy 为头心，r 为头半径，s 为格子尺寸）
function drawHead(ctx: Ctx, hx: number, hy: number, r: number, s: number, facing: number, back: boolean): void {
  if (back) {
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
    face.addColorStop(0, P.faceTop);
    face.addColorStop(1, P.faceBottom);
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
      bg.addColorStop(0, P.blush0);
      bg.addColorStop(0.6, P.blush1);
      bg.addColorStop(1, P.blush2);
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
    ctx.strokeStyle = P.brow;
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
    ctx.strokeStyle = P.mouth;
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

  // 正面：两只垂耳 + 居中脸蛋 + 羊毛帽
  ear(ctx, hx - r * 1.12, hy + r * 0.42, r, -0.4);
  ear(ctx, hx + r * 1.12, hy + r * 0.42, r, 0.4);

  const fx = hx;
  const facePath = (): void => {
    ctx.beginPath();
    ctx.ellipse(fx, hy + r * 0.18, r * 0.86, r * 0.8, 0, 0, Math.PI * 2);
  };
  const face = ctx.createLinearGradient(0, hy - r * 0.55, 0, hy + r * 1.0);
  face.addColorStop(0, P.faceTop);
  face.addColorStop(1, P.faceBottom);
  facePath();
  ctx.fillStyle = face;
  ctx.fill();

  woolCloud(ctx, fx, hy, r, CROWN_PUFFS, CROWN_CURLS);

  // 腮红：柔和的粉，裁在脸里不溢到羊毛上
  const blush = (bx: number, byy: number): void => {
    const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.32);
    bg.addColorStop(0, P.blush0);
    bg.addColorStop(0.6, P.blush1);
    bg.addColorStop(1, P.blush2);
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
    ctx.strokeStyle = P.brow;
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
  ctx.strokeStyle = P.mouth;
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

// 站立时的摇摆节奏：整只羊绕脚底左右摇，脑袋和围巾尾巴带一点滞后
const SWAY_HZ = 0.37; // 约 2.7 秒来回一次
const SWAY_TILT = 0.13; // 整只羊倾斜幅度（弧度，约 ±7.4°）
const HEAD_LAG = 0.075; // 脑袋反向轻晃幅度（弧度）

export function drawPlayer(ctx: Ctx, cx: number, cy: number, s: number, dir: Dir, walk: number, moving: boolean, time = 0, swayK = 1): void {
  const swing = moving ? Math.sin(walk * Math.PI) : 0;
  const phase = time * Math.PI * 2 * SWAY_HZ;
  const sway = moving ? 0 : Math.sin(phase) * swayK;
  const tilt = sway * SWAY_TILT;
  const bob = Math.abs(swing) * s * 0.028;
  const r = s * 0.25;
  const back = dir === 0;
  const facing = dir === 2 ? -1 : dir === 3 ? 1 : 0;

  // 影子：不跟着身体转，摇摆时略微变宽
  ctx.fillStyle = P.shadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * (0.275 + Math.abs(sway) * 0.012), s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 以脚底为轴：走路上下颠，站立时左右轻摇
  ctx.save();
  ctx.translate(cx, cy + s * 0.33);
  ctx.rotate(tilt);
  ctx.translate(-cx, -(cy + s * 0.33));

  const y = cy - bob;
  const hy = y - s * 0.14;
  const hx = cx + facing * r * 0.1;

  // 小蹄子
  ctx.fillStyle = P.hoof;
  const fw = s * 0.085;
  const fh = s * 0.07;
  rr(ctx, cx - s * 0.125, y + s * 0.3 + swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();
  rr(ctx, cx + s * 0.04, y + s * 0.3 - swing * s * 0.025, fw, fh, s * 0.03);
  ctx.fill();

  // 身体：小羊毛团
  const by = y + s * 0.155;
  woolCloud(ctx, cx - facing * s * 0.012, by, s * 0.15, BODY_PUFFS, BODY_CURLS);

  // 珊瑚红围巾 + 小尾巴（走路时随步点甩，站立时跟着摇摆轻轻荡）+ 金铃铛
  rr(ctx, cx - s * 0.155, y + s * 0.08, s * 0.31, s * 0.07, s * 0.035);
  ctx.fillStyle = P.scarf;
  ctx.fill();
  const tailSwing = moving ? swing : -Math.sin(phase - 0.7) * 0.85 * swayK;
  const tailX = cx + (facing === 0 ? 1 : -facing) * s * 0.08;
  rr(ctx, tailX, y + s * 0.105 + tailSwing * s * 0.022, s * 0.085, s * 0.13, s * 0.03);
  ctx.fillStyle = P.scarfDark;
  ctx.fill();
  {
    const bx = cx + (facing === 0 ? -0.005 : facing * 0.035) * s;
    const bcy = y + s * 0.152;
    const br = s * 0.042;
    const bg = ctx.createRadialGradient(bx - br * 0.3, bcy - br * 0.35, br * 0.1, bx, bcy, br * 1.05);
    bg.addColorStop(0, P.bellHi);
    bg.addColorStop(0.55, P.bellMid);
    bg.addColorStop(1, P.bellLo);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, bcy, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.bellLine;
    ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.stroke();
    ctx.strokeStyle = P.bellShade;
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

  // 脑袋：绕脖子反向轻晃一点，像软软的果冻
  ctx.save();
  ctx.translate(hx, hy + r * 0.85);
  ctx.rotate(-sway * HEAD_LAG);
  ctx.translate(-hx, -(hy + r * 0.85));
  drawHead(ctx, hx, hy, r, s, facing, back);
  ctx.restore();

  ctx.restore();
}
