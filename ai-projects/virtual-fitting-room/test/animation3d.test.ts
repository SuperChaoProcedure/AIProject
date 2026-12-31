import { describe, expect, it } from 'vitest';
import {
  FITTING_ANIM_SPECS,
  sampleFitting,
  sampleReturn,
} from '../src/three/animation';
import type { AnimationPreset } from '../src/types';

const presets: AnimationPreset[] = ['coat-swing', 'dress-flow', 'knit-soft', 'shirt-crisp'];

describe('3D 穿衣动画时间曲线', () => {
  it('四个预设的时长都在 600–1200ms 之间', () => {
    for (const preset of presets) {
      const spec = FITTING_ANIM_SPECS[preset];
      expect(spec.duration).toBeGreaterThanOrEqual(600);
      expect(spec.duration).toBeLessThanOrEqual(1200);
      expect(spec.preset).toBe(preset);
    }
  });

  it('起点：位移/旋转/缩放进度为 0，衣服还保持收拢；终点：全部归位且布料冲量归零', () => {
    for (const preset of presets) {
      const spec = FITTING_ANIM_SPECS[preset];
      const start = sampleFitting(preset, 0);
      expect(start.position).toBe(0);
      expect(start.rotation).toBe(0);
      expect(start.scale).toBe(0);
      expect(start.lift).toBe(0);
      expect(start.unfoldX).toBeLessThan(1);
      expect(start.unfoldY).toBeLessThan(1);
      expect(start.clothKick).toBeGreaterThan(0.5);
      expect(start.done).toBe(false);
      expect(spec.fold).toBeGreaterThan(0);

      const end = sampleFitting(preset, 1);
      expect(end.position).toBeCloseTo(1, 5);
      expect(end.rotation).toBeCloseTo(1, 5);
      expect(end.scale).toBeCloseTo(1, 5);
      expect(end.unfoldX).toBeCloseTo(1, 4);
      expect(end.unfoldY).toBeCloseTo(1, 4);
      expect(end.lift).toBeCloseTo(0, 5);
      expect(end.sway).toBeCloseTo(0, 5);
      expect(end.bounce).toBeCloseTo(0, 5);
      expect(end.clothKick).toBe(0);
      expect(end.done).toBe(true);
    }
  });

  it('位移进度单调不回退，旋转/缩放进度也在 [0,1] 内', () => {
    for (const preset of presets) {
      let prevPos = -1;
      let prevRot = -1;
      for (let i = 0; i <= 40; i += 1) {
        const s = sampleFitting(preset, i / 40);
        expect(s.position).toBeGreaterThanOrEqual(prevPos - 1e-9);
        expect(s.rotation).toBeGreaterThanOrEqual(prevRot - 1e-9);
        expect(s.position).toBeLessThanOrEqual(1.0000001);
        expect(s.rotation).toBeLessThanOrEqual(1.0000001);
        expect(s.scale).toBeGreaterThanOrEqual(0);
        expect(s.scale).toBeLessThanOrEqual(1.0000001);
        expect(s.lift).toBeGreaterThanOrEqual(0);
        expect(s.lift).toBeLessThanOrEqual(1.0000001);
        prevPos = s.position;
        prevRot = s.rotation;
      }
    }
  });

  it('动画中段有展开过冲（unfoldX 超过 1）与落位回弹，布料冲量持续衰减', () => {
    for (const preset of presets) {
      let maxUnfold = 0;
      let maxAbsBounce = 0;
      let prevKick = Infinity;
      for (let i = 0; i <= 60; i += 1) {
        const s = sampleFitting(preset, i / 60);
        maxUnfold = Math.max(maxUnfold, s.unfoldX);
        maxAbsBounce = Math.max(maxAbsBounce, Math.abs(s.bounce));
        expect(s.clothKick).toBeLessThanOrEqual(prevKick + 1e-6);
        prevKick = s.clothKick;
      }
      expect(maxUnfold).toBeGreaterThan(1);
      expect(maxAbsBounce).toBeGreaterThan(0.005);
    }
  });

  it('t 超出范围会被夹紧', () => {
    const s = sampleFitting('coat-swing', 1.8);
    expect(s.done).toBe(true);
    expect(s.position).toBe(1);
    const s0 = sampleFitting('coat-swing', -0.5);
    expect(s0.position).toBe(0);
    expect(s0.done).toBe(false);
  });

  it('落空回位动画 320ms 内缓入到终点并淡出', () => {
    const start = sampleReturn(0);
    expect(start.progress).toBe(0);
    expect(start.opacity).toBe(1);
    expect(start.done).toBe(false);
    const mid = sampleReturn(0.5);
    expect(mid.progress).toBeGreaterThan(0);
    expect(mid.progress).toBeLessThan(0.5);
    expect(mid.opacity).toBe(1);
    const late = sampleReturn(0.9);
    expect(late.opacity).toBeLessThan(1);
    const end = sampleReturn(1);
    expect(end.progress).toBeCloseTo(1, 5);
    expect(end.opacity).toBe(0);
    expect(end.done).toBe(true);
  });
});
