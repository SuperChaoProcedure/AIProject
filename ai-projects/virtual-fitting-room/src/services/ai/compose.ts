import { computeWornSlot } from '../../lib/geometry';
import { loadImage } from '../../lib/image';
import type { GarmentInput, NormalizedBox, PersonImage } from '../../types';

/**
 * Mock 试穿合成：把真人照片与衣服抠图按「人体框 + 衣服穿着参数」合成成一张结果图。
 * 真实服务接入后，这一步会由服务端的人像/姿态模型替代（见 remoteAiService.ts）。
 * 主试衣场景本身是 WebGL 3D 渲染，这里的 2D 合成仅用于生成「真人试穿结果图」。
 */
export async function composeTryOnResult(
  personImage: PersonImage,
  garment: GarmentInput,
  bodyBox: NormalizedBox,
  maxSide = 1400,
): Promise<string> {
  const base = await loadImage(personImage.dataUrl);
  const cut = await loadImage(garment.image);

  const naturalW = base.naturalWidth || personImage.width;
  const naturalH = base.naturalHeight || personImage.height;
  const scale = Math.min(1, maxSide / Math.max(naturalW, naturalH));
  const W = Math.max(1, Math.round(naturalW * scale));
  const H = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用，无法合成试穿结果');

  ctx.drawImage(base, 0, 0, W, H);

  // 舞台宽高比 = 图片宽高比时，映射是恒等变换，槽位直接落在原图坐标系里
  const aspect = W / H;
  const placement = {
    position: garment.modelPosition,
    scale: garment.modelScale,
    rotation: garment.modelRotation,
  };
  const slot = computeWornSlot(bodyBox, placement, aspect, aspect);
  const w = slot.w * W;
  const h = slot.h * H;

  ctx.save();
  ctx.translate(slot.cx * W, slot.cy * H);
  ctx.rotate((slot.rotation * Math.PI) / 180);
  ctx.globalAlpha = garment.overlayOpacity ?? 1;
  ctx.shadowColor = 'rgba(20, 14, 8, 0.22)';
  ctx.shadowBlur = W * 0.012;
  ctx.shadowOffsetY = W * 0.006;
  ctx.drawImage(cut, -w / 2, -h / 2, w, h);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.9);
}
