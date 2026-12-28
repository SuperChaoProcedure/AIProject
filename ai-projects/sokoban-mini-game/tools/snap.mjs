// 开发用：用无头 Edge 打开浏览器预览页，按几次键，截一张图，顺便把页面报错打出来
// 用法：node tools/snap.mjs <输出.png> [查询串，如 ?level=3] [按键，逗号分隔，如 ArrowDown,ArrowDown] [点击 "x,y;x,y"，画布逻辑坐标] [截图前再等多少毫秒]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [out, query = '', keys = '', clicks = '', wait = '0', zoom = ''] = process.argv.slice(2);
const port = 9400 + Math.floor(Math.random() * 500);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = path.join(os.tmpdir(), 'sokoban-snap-' + port);
const page = 'file:///' + path.join(root, 'web/index.html').replace(/\\/g, '/') + query;

const proc = spawn(edge, [
  '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--window-size=520,900', '--hide-scrollbars', '--force-device-scale-factor=2', '--no-first-run', 'about:blank',
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = Math.floor(Math.random() * 1e9);
  const onMsg = (raw) => {
    const m = JSON.parse(raw.data);
    if (m.id !== id) return;
    ws.removeEventListener('message', onMsg);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  };
  ws.addEventListener('message', onMsg);
  ws.send(JSON.stringify({ id, method, params }));
});

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {
      // 浏览器还没起来
    }
  }
  if (!target) throw new Error('浏览器没有启动');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const errors = [];
  ws.addEventListener('message', (raw) => {
    const m = JSON.parse(raw.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' '));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: page });
  await sleep(1200);

  const VK = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, z: 90, r: 82 };
  for (const key of keys.split(',').filter(Boolean)) {
    const code = key.length === 1 ? 'Key' + key.toUpperCase() : key;
    const base = { key, code, windowsVirtualKeyCode: VK[key] ?? 0 };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(260);
  }

  // 可选：点若干个点，格式 "x,y;x,y"（游戏画布内的逻辑坐标）
  const rect = await send('Runtime.evaluate', { expression: 'JSON.stringify(document.getElementById("game").getBoundingClientRect())', returnByValue: true });
  const box = JSON.parse(rect.result.value);
  for (const pair of (clicks.split(';')).filter(Boolean)) {
    const [x, y] = pair.split(',').map(Number).map((v, i) => v + (i ? box.top : box.left));
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(320);
  }
  await sleep(Number(wait) || 0);

  let clip;
  if (zoom) {
    const [zx, zy, half = 45] = zoom.split(',').map(Number);
    clip = { x: zx + box.left - half, y: zy + box.top - half, width: half * 2, height: half * 2, scale: 4 };
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log('saved', out, errors.length ? '\n页面报错:\n' + errors.join('\n') : '无页面报错');
} finally {
  try {
    ws && (await send('Browser.close'));
  } catch {
    // 浏览器已经关了
  }
  proc.kill();
}
