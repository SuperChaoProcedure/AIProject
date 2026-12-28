// 开发用：无头 Edge 打开预览页，整页截图并输出页面报错
// 用法：node snap.mjs <输出.png> [宽] [高] [缩放倍数]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const [out, w = '1200', h = '900', dsf = '2'] = process.argv.slice(2);
const port = 9400 + Math.floor(Math.random() * 500);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = path.join(os.tmpdir(), 'crate-preview-' + port);
const page = 'file:///' + path.join(dir, 'index.html').replace(/\\/g, '/');

const proc = spawn(edge, [
  '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  `--window-size=${w},${h}`, '--hide-scrollbars', '--force-device-scale-factor=' + dsf, '--no-first-run', 'about:blank',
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
  await send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h), deviceScaleFactor: Number(dsf), mobile: false });
  await send('Page.navigate', { url: page });
  await sleep(1000);
  const clipArg = process.argv[6];
  let clip;
  if (clipArg) {
    const [cx, cy, cw, ch, cs = '2'] = clipArg.split(',').map(Number);
    clip = { x: cx, y: cy, width: cw, height: ch, scale: cs };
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
