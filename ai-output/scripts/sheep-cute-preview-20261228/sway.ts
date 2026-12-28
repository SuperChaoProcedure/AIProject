// 小羊站立摇摆动效 · 一周期分帧预览（开发用一次性脚本）
import { drawPlayer } from '../../../ai-projects/sokoban-mini-game/src/render/player';
import { C } from '../../../ai-projects/sokoban-mini-game/src/render/pal';

type G = CanvasRenderingContext2D;
const K = 2;
const PERIOD = 1 / 0.37; // 与 player.ts 里 SWAY_HZ 对应

function txt(g: G, str: string, x: number, y: number, size: number, color: string, weight = 400, align: CanvasTextAlign = 'left'): void {
  g.font = `${weight >= 600 ? 'bold' : 'normal'} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function main(): void {
  const W = 1200;
  const H = 560;
  const cv = document.getElementById('sheet') as HTMLCanvasElement;
  cv.width = W * K;
  cv.height = H * K;
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  const g = cv.getContext('2d')!;
  g.scale(K, K);

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.bgTop);
  bg.addColorStop(1, C.bgBottom);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  txt(g, '小羊 · 站立摇摆动效（一个周期 2.7 秒）', 40, 46, 26, C.ink, 700);
  txt(g, '站立不动时整只羊绕脚底左右轻摇 ±7.4°，脑袋反向慢半拍，围巾尾巴跟着荡；走路时切换为小蹄子交替 + 上下轻颠', 40, 84, 13.5, C.inkSoft);

  const frames: { deg: number; label: string }[] = [
    { deg: 0, label: '0° · 回正' },
    { deg: 90, label: '90° · 摇到最右' },
    { deg: 180, label: '180° · 回正' },
    { deg: 270, label: '270° · 摇到最左' },
  ];
  const s = 205;
  const baseY = 318;
  frames.forEach((f, i) => {
    const cx = 170 + i * 287;
    // 卡片
    g.save();
    g.shadowColor = 'rgba(120,68,86,0.14)';
    g.shadowBlur = 20;
    g.shadowOffsetY = 8;
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.beginPath();
    g.roundRect(cx - 128, 116, 256, 360, 24);
    g.fill();
    g.restore();
    // 中轴参考线
    g.save();
    g.strokeStyle = 'rgba(140,107,121,0.35)';
    g.lineWidth = 1.5;
    g.setLineDash([5, 6]);
    g.beginPath();
    g.moveTo(cx, 136);
    g.lineTo(cx, 430);
    g.stroke();
    g.restore();

    drawPlayer(g, cx, baseY, s, 1, 0, false, (f.deg / 360) * PERIOD);
    txt(g, f.label, cx, 446, 13.5, C.ink, 700, 'center');
  });

  txt(g, '虚线是站立位置的中轴：身体整体倾斜，脑袋反向轻晃，尾巴比身体慢半拍', 40, 524, 12, C.inkFaint);
}

main();
