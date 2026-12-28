// 浏览器和微信小游戏的差异都收在这里，其余代码只用下面这几个方法
function createPlatform() {
  if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') return wechat();
  return web();
}

function wechat() {
  const canvas = wx.createCanvas(); // 第一次调用拿到的是屏幕上的主画布
  const listeners = { down: [], up: [], resize: [] };
  const emit = (type, x, y) => {
    for (const fn of listeners[type]) fn(x, y);
  };
  const info = () => {
    // getWindowInfo 基础库 2.20.1 起才有，旧版本退回 getSystemInfoSync
    // 字段名统一成和网页端一样的 width / height / dpr
    if (wx.getWindowInfo) {
      const w = wx.getWindowInfo();
      return { width: w.windowWidth, height: w.windowHeight, dpr: w.pixelRatio };
    }
    const s = wx.getSystemInfoSync();
    return { width: s.windowWidth, height: s.windowHeight, dpr: s.pixelRatio };
  };
  let size = info();

  if (wx.onTouchStart) wx.onTouchStart((res) => emit('down', res.changedTouches[0].clientX, res.changedTouches[0].clientY));
  if (wx.onTouchEnd) wx.onTouchEnd((res) => emit('up', res.changedTouches[0].clientX, res.changedTouches[0].clientY));
  if (wx.onWindowResize) {
    wx.onWindowResize(() => {
      size = info();
      for (const fn of listeners.resize) fn();
    });
  }

  return {
    canvas,
    size: () => size,
    onDown: (fn) => listeners.down.push(fn),
    onUp: (fn) => listeners.up.push(fn),
    onResize: (fn) => listeners.resize.push(fn),
    onKey: () => {},
    nextFrame: (fn) => (canvas.requestAnimationFrame || requestAnimationFrame)(fn),
    get: (key) => {
      try {
        const v = wx.getStorageSync(key);
        return v === '' ? null : v;
      } catch (e) {
        return null;
      }
    },
    set: (key, value) => {
      try {
        wx.setStorageSync(key, value);
      } catch (e) {
        // 存不了不影响游戏
      }
    },
    vibrate: () => {
      if (wx.vibrateShort) wx.vibrateShort({ type: 'light', fail: () => {} });
    }
  };
}

function web() {
  const canvas = document.getElementById('game');
  const listeners = { down: [], up: [], resize: [], key: [] };
  const size = () => ({ width: window.innerWidth, height: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) });

  window.addEventListener('pointerdown', (e) => {
    for (const fn of listeners.down) fn(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    for (const fn of listeners.up) fn(e.clientX, e.clientY);
  });
  window.addEventListener('resize', () => {
    for (const fn of listeners.resize) fn();
  });
  const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ' ': 'action', Enter: 'action' };
  window.addEventListener('keydown', (e) => {
    const k = KEYS[e.key];
    if (!k) return;
    e.preventDefault();
    for (const fn of listeners.key) fn(k);
  });

  return {
    canvas,
    size,
    onDown: (fn) => listeners.down.push(fn),
    onUp: (fn) => listeners.up.push(fn),
    onResize: (fn) => listeners.resize.push(fn),
    onKey: (fn) => listeners.key.push(fn),
    nextFrame: (fn) => requestAnimationFrame(fn),
    get: (key) => {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    set: (key, value) => {
      try {
        localStorage.setItem(key, String(value));
      } catch (e) {
        // 存不了不影响游戏
      }
    },
    vibrate: () => {
      if (navigator.vibrate) navigator.vibrate(12);
    }
  };
}

module.exports = { createPlatform };
