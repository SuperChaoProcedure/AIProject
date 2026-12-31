import type { NormalizedBox, Vec2 } from '../types';

/** 2D 合成用的摆放参数（mock 真人结果图 / 对比区域）。 */
export type Placement = {
  position: Vec2;
  scale: Vec2;
  rotation: number;
};

/** 穿在模特身上的图层在「舞台归一化坐标系」中的位置（全部 0..1，相对舞台宽/高）。 */
export interface WornSlot {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rotation: number;
}

export interface CoverMapping {
  /** 图片 x 方向相对舞台的缩放（>1 表示左右被裁切） */
  kx: number;
  /** 图片 y 方向相对舞台的缩放（>1 表示上下被裁切） */
  ky: number;
  /** 舞台坐标系里图片左上角的偏移（通常为负） */
  ox: number;
  oy: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 计算 base 图（object-fit: cover）铺进给定宽高比舞台后的映射关系。
 * 归一化坐标按轴独立：图片的 x 归一化到宽、y 归一化到高。
 */
export function mapImageToStage(imageAspect: number, stageAspect: number): CoverMapping {
  if (imageAspect > stageAspect) {
    const kx = imageAspect / stageAspect;
    return { kx, ky: 1, ox: (1 - kx) / 2, oy: 0 };
  }
  const ky = stageAspect / imageAspect;
  return { kx: 1, ky, ox: 0, oy: (1 - ky) / 2 };
}

/** 真人照片的舞台宽高比：尽量贴近原图比例，但限制在合理区间内避免版面跳动过大。 */
export function stageAspectForImage(imageAspect: number, min = 0.56, max = 0.82): number {
  return clamp(imageAspect, min, max);
}

/** 由「人体框 + 衣服穿着参数」推导出衣服图层在舞台上的位置（仅 mock 2D 合成使用）。 */
export function computeWornSlot(
  bodyBox: NormalizedBox,
  placement: Placement,
  imageAspect: number,
  stageAspect: number,
): WornSlot {
  const map = mapImageToStage(imageAspect, stageAspect);
  const icx = bodyBox.x + bodyBox.w * placement.position.x;
  const icy = bodyBox.y + bodyBox.h * placement.position.y;
  const iw = bodyBox.w * placement.scale.x;
  const ih = bodyBox.h * placement.scale.y;
  return {
    cx: map.ox + icx * map.kx,
    cy: map.oy + icy * map.ky,
    w: iw * map.kx,
    h: ih * map.ky,
    rotation: placement.rotation,
  };
}

/** 判断一个视口坐标点是否落在（可外扩 margin 像素的）矩形内。 */
export function pointInRect(
  px: number,
  py: number,
  rect: { left: number; top: number; width: number; height: number },
  margin = 0,
): boolean {
  return (
    px >= rect.left - margin &&
    px <= rect.left + rect.width + margin &&
    py >= rect.top - margin &&
    py <= rect.top + rect.height + margin
  );
}

export function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}
