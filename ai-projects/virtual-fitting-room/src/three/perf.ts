/** 设备性能探测与 WebGL 可用性检查。 */

export interface PerfProfile {
  lowPerf: boolean;
  /** Canvas 的 dpr 范围 */
  dpr: [number, number];
  shadows: boolean;
  antialias: boolean;
  /** 布料模拟强度倍率 */
  clothIntensity: number;
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

export function detectPerfProfile(): PerfProfile {
  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithHints) : null;
  const cores = nav?.hardwareConcurrency ?? 8;
  const memory = nav?.deviceMemory ?? 8;
  const saveData = !!nav?.connection?.saveData;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowPerf = cores <= 4 || memory <= 4 || saveData;
  return {
    lowPerf,
    dpr: lowPerf ? [1, 1.25] : [1, 2],
    shadows: !lowPerf,
    antialias: !lowPerf,
    clothIntensity: reduced ? 0.55 : lowPerf ? 0.75 : 1,
  };
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return true;
  } catch {
    return false;
  }
}
