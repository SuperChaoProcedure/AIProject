import type { NormalizedBox } from '../types';

/** 3D 场景里默认模特的总高度（脚底 0 → 头顶约 1.80）。 */
export const MODEL_HEIGHT = 1.8;

export interface PersonStageLayout {
  /** 真人照片作为 3D 场景中的立牌（billboard）时的尺寸与位置 */
  plane: { width: number; height: number; centerY: number };
  /** 照片中人体区域在 3D 空间中的位置（用于对齐 3D 服装与落点检测） */
  body: { centerX: number; bottomY: number; height: number; width: number };
  /** 3D 服装穿在真人照片上时的摆放（与默认模特同一套坐标约定：原点在脚底中心） */
  garment: { position: [number, number, number]; scale: number };
}

/**
 * 真人照片替换默认模特时的 3D 布局：
 * 照片以 1.8 高的立牌贴在 z=0 平面，服装仍使用同一批 3D 网格，
 * 按检测出的人体框（bodyBox）缩放并贴合到人体区域，z 方向略微前移避免穿插。
 */
export function computePersonStageLayout(imageAspect: number, bodyBox: NormalizedBox): PersonStageLayout {
  const H = MODEL_HEIGHT;
  const W = H * Math.max(0.3, imageAspect);
  const bodyH = bodyBox.h * H;
  const bodyW = bodyBox.w * W;
  const centerX = (bodyBox.x + bodyBox.w / 2 - 0.5) * W;
  const bottomY = (1 - (bodyBox.y + bodyBox.h)) * H;
  const scale = (bodyH / 1.78) * 1.04;
  return {
    plane: { width: W, height: H, centerY: H / 2 },
    body: { centerX, bottomY, height: bodyH, width: bodyW },
    garment: { position: [centerX, bottomY, 0.06], scale },
  };
}

/** 默认模特（3D 场景原点在脚底中心）上服装的标准摆放。 */
export const MANNEQUIN_GARMENT_TRANSFORM = {
  position: [0, 0, 0] as [number, number, number],
  rotation: [0, 0, 0] as [number, number, number],
  scale: 1,
};
