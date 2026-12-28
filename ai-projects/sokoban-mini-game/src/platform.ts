// 平台适配层：游戏逻辑只认这里的接口，不直接碰 wx 或浏览器

declare const wx: any;

export interface Screen {
  width: number; // 逻辑像素，画布内所有坐标都用它
  height: number;
  dpr: number;
  safeTop: number; // 刘海挡住的高度
  safeBottom: number; // 底部横条挡住的高度
}

export interface Pointer {
  id: number;
  x: number;
  y: number;
}

export type PointerType = 'down' | 'move' | 'up';
export type PointerHandler = (type: PointerType, p: Pointer) => void;

export interface Platform {
  screen: Screen;
  canvas: any;
  createCanvas(): any;
  getStorage(key: string): string | null;
  setStorage(key: string, value: string): void;
  vibrate(): void;
  onPointer(cb: PointerHandler): void;
  onKey(cb: (key: string) => void): void;
}

export function onFrame(cb: (t: number) => void): void {
  const loop = (t: number): void => {
    cb(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function createPlatform(): Platform {
  // 不用 globalThis：老版本 iOS 的 JS 内核没有它
  const g = typeof wx !== 'undefined' ? wx : undefined;
  if (g && typeof g.createCanvas === 'function') return createWx(g);
  return createWeb();
}

function createWx(g: any): Platform {
  // 新基础库用 getWindowInfo，旧的没有这个接口时退回 getSystemInfoSync
  const info = g.getWindowInfo ? g.getWindowInfo() : g.getSystemInfoSync();
  const dpr = info.pixelRatio || 2;
  const canvas = g.createCanvas();
  canvas.width = info.windowWidth * dpr;
  canvas.height = info.windowHeight * dpr;
  const safe = info.safeArea;
  const screen: Screen = {
    width: info.windowWidth,
    height: info.windowHeight,
    dpr,
    safeTop: safe ? safe.top : 0,
    safeBottom: safe ? info.windowHeight - safe.bottom : 0,
  };
  const pick = (t: any) => ({ id: t.identifier ?? 0, x: t.clientX ?? t.pageX, y: t.clientY ?? t.pageY });
  return {
    screen,
    canvas,
    createCanvas: () => g.createCanvas(),
    getStorage: (k) => {
      const v = g.getStorageSync(k);
      return v === '' || v === undefined ? null : String(v);
    },
    setStorage: (k, v) => g.setStorageSync(k, v),
    vibrate: () => {
      try {
        g.vibrateShort({ type: 'light' });
      } catch {
        // 个别机型没有震动
      }
    },
    onPointer: (cb) => {
      g.onTouchStart((e: any) => { for (const t of e.touches) cb('down', pick(t)); });
      g.onTouchMove((e: any) => { for (const t of e.touches) cb('move', pick(t)); });
      const end = (e: any) => { for (const t of e.changedTouches) cb('up', pick(t)); };
      g.onTouchEnd(end);
      g.onTouchCancel(end);
    },
    onKey: () => {},
  };
}

function createWeb(): Platform {
  const frame = document.getElementById('frame') as HTMLElement;
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const narrow = window.innerWidth < 460;
  const width = narrow ? window.innerWidth : 375;
  const height = Math.max(600, narrow ? window.innerHeight : Math.min(780, window.innerHeight - 48));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  frame.style.width = width + 'px';
  frame.style.height = height + 'px';

  const toLocal = (e: PointerEvent): Pointer => {
    const r = canvas.getBoundingClientRect();
    return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = new Set<number>();

  return {
    screen: { width, height, dpr, safeTop: 0, safeBottom: 0 },
    canvas,
    createCanvas: () => document.createElement('canvas'),
    getStorage: (k) => {
      try {
        return window.localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    setStorage: (k, v) => {
      try {
        window.localStorage.setItem(k, v);
      } catch {
        // 隐私模式下可能不让存
      }
    },
    vibrate: () => {
      try {
        navigator.vibrate && navigator.vibrate(12);
      } catch {
        // 桌面浏览器没有震动
      }
    },
    onPointer: (cb) => {
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (e) => {
        down.add(e.pointerId);
        canvas.setPointerCapture(e.pointerId);
        cb('down', toLocal(e));
      });
      canvas.addEventListener('pointermove', (e) => {
        if (down.has(e.pointerId)) cb('move', toLocal(e));
      });
      const up = (e: PointerEvent): void => {
        if (!down.delete(e.pointerId)) return;
        cb('up', toLocal(e));
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
    },
    onKey: (cb) => {
      window.addEventListener('keydown', (e) => {
        if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
        if (!e.repeat) cb(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      });
    },
  };
}
