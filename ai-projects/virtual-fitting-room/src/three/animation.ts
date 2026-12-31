import type { AnimationPreset } from '../types';

/**
 * 3D 穿衣动画的时间曲线（纯函数，可在 Node 里单测）。
 *
 * 穿衣过程分四段（总时长 600–1200ms，按服装预设不同）：
 *   1. 位移：衣服从拖拽/衣柜方向飞向模特身上的目标位置，带一条向上的抛物线弧；
 *   2. 旋转：衣身从手持的倾斜角度转正，带一点惯性摆动；
 *   3. 展开 + 缩放：从略收拢的状态展开到 1:1，末尾有轻微回弹；
 *   4. 贴合：布料模拟收到一次冲量（clothKick 衰减到 0），下摆/裙摆晃动后稳定。
 */

export interface FittingAnimSpec {
  preset: AnimationPreset;
  /** 毫秒 */
  duration: number;
  /** 位移弧线抬升高度（世界单位） */
  lift: number;
  /** 旋转惯性摆动幅度（弧度） */
  sway: number;
  /** 展开时横向收拢量（0.2 = 起始宽度 80%） */
  fold: number;
  /** 落位回弹幅度（相对缩放） */
  bounce: number;
  /** 布料冲量强度 */
  clothKick: number;
}

export const FITTING_ANIM_SPECS: Record<AnimationPreset, FittingAnimSpec> = {
  'coat-swing': { preset: 'coat-swing', duration: 1000, lift: 0.22, sway: 0.32, fold: 0.2, bounce: 0.055, clothKick: 1.35 },
  'dress-flow': { preset: 'dress-flow', duration: 1120, lift: 0.16, sway: 0.42, fold: 0.18, bounce: 0.04, clothKick: 1.65 },
  'knit-soft': { preset: 'knit-soft', duration: 880, lift: 0.14, sway: 0.2, fold: 0.16, bounce: 0.035, clothKick: 0.85 },
  'shirt-crisp': { preset: 'shirt-crisp', duration: 780, lift: 0.12, sway: 0.16, fold: 0.14, bounce: 0.028, clothKick: 0.7 },
};

export interface FittingSample {
  /** 原始进度 0..1 */
  t: number;
  /** 位移进度（缓入缓出）0..1 */
  position: number;
  /** 位移弧线抬升 0..1（sin 弧） */
  lift: number;
  /** 旋转转正进度 0..1 */
  rotation: number;
  /** 旋转惯性摆动（弧度，已衰减） */
  sway: number;
  /** 整体缩放进度 0..1 */
  scale: number;
  /** 横向展开系数（≈0.8 → 1.0，带轻微过冲） */
  unfoldX: number;
  /** 纵向展开系数（≈0.9 → 1.0） */
  unfoldY: number;
  /** 落位回弹（相对缩放增量，可为正负） */
  bounce: number;
  /** 布料冲量强度（起始最大，结束前衰减到 0） */
  clothKick: number;
  /** 是否已到终点 */
  done: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeOutBack(t: number, s = 1.15): number {
  const x = clamp01(t);
  const c3 = s + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
}

export function sampleFitting(preset: AnimationPreset, tRaw: number): FittingSample {
  const spec = FITTING_ANIM_SPECS[preset];
  const t = clamp01(tRaw);
  const position = easeInOutCubic(t / 0.72);
  const lift = Math.sin(Math.PI * clamp01(t / 0.85));
  const rotation = easeOutCubic(t / 0.7);
  const sway = Math.sin(t * Math.PI * 3.2) * spec.sway * Math.pow(1 - t, 1.6);
  const scale = easeOutCubic(t / 0.8);
  // 展开：前 15% 还保持收拢，随后展开并轻微过冲
  const unfoldT = clamp01((t - 0.12) / 0.62);
  const unfoldBase = easeOutBack(unfoldT, 1.4);
  const unfoldX = 1 - spec.fold * (1 - unfoldBase) * 0.75;
  const unfoldY = 1 - spec.fold * 0.45 * (1 - easeOutCubic(t / 0.75));
  // 落位回弹：最后 40% 一次逐渐衰减的过冲
  const bounceT = clamp01((t - 0.58) / 0.42);
  const bounce = Math.sin(bounceT * Math.PI * 2) * spec.bounce * (1 - bounceT) * (t < 0.58 ? 0 : 1);
  const clothKick = t >= 1 ? 0 : Math.exp(-t * 3.0) * (1 - t);
  return {
    t,
    position,
    lift,
    rotation,
    sway,
    scale,
    unfoldX,
    unfoldY,
    bounce,
    clothKick: Math.max(0, clothKick),
    done: tRaw >= 1,
  };
}

/** 拖拽落空时的回位动画进度（320ms，缓入）。 */
export function sampleReturn(tRaw: number): { progress: number; opacity: number; done: boolean } {
  const t = clamp01(tRaw);
  return {
    progress: easeInCubic(t),
    opacity: t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1,
    done: tRaw >= 1,
  };
}
