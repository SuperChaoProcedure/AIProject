/**
 * 端到端界面验证（本机 Edge / Chrome + playwright-core，无需下载浏览器）：
 *   npm run dev                      # 另开终端，默认 http://127.0.0.1:5173
 *   node tools/verify-ui.mjs         # 可用 APP_URL 指定地址
 *
 * 覆盖（3D 版本）：
 *  A. 首屏：3D Canvas / WebGL、GLB 模特加载完成、衣柜、按钮禁用态、空状态
 *  B. 鼠标拖拽衣柜卡片 → 3D 射线落点反馈（near-model）→ 松手 3D 穿衣动画 → worn
 *  C. 拖到区域外：衣服飞回、保持原穿着
 *  D. 点击「试穿」快捷上身 → 撤销回到上一套
 *  E. 直接拖动穿在 3D 模特身上的衣服（射线拾取）→ 重新上身
 *  F. 相机：拖动旋转、滚轮缩放、重置视角
 *  G. 四件 3D 服装依次上身
 *  H. 真人照片（示例照）→ 检测 → 3D 立牌 + 真人试穿结果 → 换衣自动重跑 → 故障演练 + 重试 → 恢复默认
 *  I. 非法文件校验
 *  J. 保存 / 灵感册 / 下载 / 重置
 *  K. 移动端：布局、触摸拖拽、单指旋转、双指缩放
 *  L. 异常恢复（独立页面）：3D 模特加载失败重试、服装 GLB 加载失败重试
 *  M. 控制台无报错
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'tools', '_verify');
fs.mkdirSync(OUT, { recursive: true });

const BASE = process.env.APP_URL || 'http://127.0.0.1:5173';
const BROWSER_CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const executablePath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('未找到可用的 Chromium 内核浏览器，请设置 BROWSER_PATH');
  process.exit(2);
}

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (v, digits = 3) => (typeof v === 'number' ? v.toFixed(digits) : String(v));
const NETWORK_NOISE = /Failed to load resource|net::ERR_|ERR_FAILED|ERR_ABORTED|Load failed|Failed to fetch/i;

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

/* ------------------------------ 主页面 ------------------------------ */
const context = await browser.newContext({ viewport: { width: 1440, height: 940 }, acceptDownloads: true });
const page = await context.newPage();
const consoleErrors = [];
const watchConsole = (p, bucket, prefix = '') => {
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (NETWORK_NOISE.test(text)) return;
    bucket.push(prefix + text);
  });
  p.on('pageerror', (e) => bucket.push(prefix + 'pageerror: ' + e.message));
};
watchConsole(page, consoleErrors);

const state = () => page.evaluate(() => window.__MIRRA_DEBUG__?.getState?.() ?? null);
const badge = async () => (await page.textContent('.state-badge span'))?.trim();
const shot = async (name, opts = {}) => {
  await sleep(100);
  await page.screenshot({ path: path.join(OUT, name), ...opts });
};
const waitState = (fn, arg, timeout = 15000) =>
  page.waitForFunction(fn, arg, { timeout }).then(() => true).catch(() => false);
const waitPhase = (phase, timeout = 8000) =>
  waitState((p) => window.__MIRRA_DEBUG__?.getState?.().phase === p, phase, timeout);
const waitWorn = (id, timeout = 9000) =>
  waitState(
    (want) => {
      const s = window.__MIRRA_DEBUG__?.getState?.();
      return s?.phase === 'worn' && s?.wornGarmentId === want;
    },
    id,
    timeout,
  );
const waitModelReady = (timeout = 25000) =>
  waitState((ms) => window.__MIRRA_DEBUG__?.getState?.().modelStatus === ms, 'ready', timeout);

/** 用调试接口截取当前 3D 舞台，并按归一化坐标采样像素（验证画面不是黑屏/黑块） */
const sampleStage = (targetPage, points) =>
  targetPage.evaluate(async (pts) => {
    const url = window.__MIRRA_DEBUG__?.capture?.('image/png');
    if (!url) return null;
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return pts.map(([fx, fy]) => {
      const d = ctx.getImageData(Math.round(fx * c.width), Math.round(fy * c.height), 1, 1).data;
      return [d[0], d[1], d[2]];
    });
  }, points);

/** 从衣柜卡片拖到 3D 舞台（鼠标）。target: center = 模特身上 / outside = 舞台右侧空白处 */
async function dragCardToStage(garmentId, { target = 'center', hold = false, settle = 520 } = {}) {
  const card = page.locator(`.garment-card[data-garment="${garmentId}"] [data-drag-visual]`);
  await card.scrollIntoViewIfNeeded();
  const cb = await card.boundingBox();
  const sb = await page.locator('.stage').boundingBox();
  const sx = cb.x + cb.width / 2;
  const sy = cb.y + cb.height / 2;
  const tx = target === 'center' ? sb.x + sb.width * 0.5 : sb.x + sb.width + 46;
  const ty = sb.y + sb.height * 0.5;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  const steps = 16;
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(sx + ((tx - sx) * i) / steps, sy + ((ty - sy) * i) / steps);
    await sleep(20);
  }
  await sleep(settle);
  if (!hold) await page.mouse.up();
  return { sx, sy, tx, ty };
}

/* ============================== A. 首屏（3D） ============================== */
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.stage canvas', { timeout: 15000 });
const modelOk = await waitModelReady();
await sleep(700);
check('3D 舞台挂载 WebGL Canvas', (await page.locator('.stage canvas').count()) === 1);
check('GLB 3D 模特加载完成', modelOk && (await state())?.modelStatus === 'ready', `status=${(await state())?.modelStatus}`);
check('WebGL 可用且渲染上下文正常', (await state())?.webglOk === true);
check('舞台显示「3D · WebGL」标识', (await page.textContent('.stage-3d-badge'))?.includes('3D · WebGL'));
check('加载完成后加载遮罩消失', (await page.locator('.stage-loading').count()) === 0);
check('Canvas 实际尺寸有效', await page.evaluate(() => {
  const c = document.querySelector('.stage canvas');
  return !!c && c.width > 100 && c.height > 100;
}));
const initPixels = await sampleStage(page, [[0.5, 0.3], [0.5, 0.6]]);
check(
  '3D 舞台渲染正常（截图像素非黑屏，背景与模特均有内容）',
  !!initPixels && initPixels[0].reduce((a, b) => a + b, 0) > 380 && initPixels[1].reduce((a, b) => a + b, 0) > 150,
  JSON.stringify(initPixels),
);
check('衣柜至少 4 件 3D 服装', (await page.locator('.garment-card').count()) >= 4, `${await page.locator('.garment-card').count()} 件`);
check('初始状态为「待试穿」', (await badge()) === '待试穿', await badge());
check('初始显示拖拽引导提示', (await page.locator('.stage-hint').count()) === 1);
check('初始对比区为空状态', (await page.locator('.compare-empty').count()) === 1 && (await page.locator('.ba-track').count()) === 0);
check(
  '保存/下载按钮初始禁用',
  (await page.locator('.header-actions button:has-text("保存")').isDisabled()) &&
    (await page.locator('.header-actions button:has-text("下载")').isDisabled()),
);
await shot('01-initial-3d.png', { fullPage: true });

/* ============================== B. 鼠标拖拽 → 3D 射线 → 穿衣动画 → 上身 ============================== */
await dragCardToStage('trench', { target: 'center', hold: true });
let s = await state();
check('拖拽激活：状态机进入 near-model', s?.phase === 'near-model' && s?.dragGarmentId === 'trench', `phase=${s?.phase}`);
check('3D 射线命中落点区域（near=true 且手持衣服）', s?.near === true && s?.held === true, `near=${s?.near} held=${s?.held}`);
check('状态徽标为「松手即可上身」', (await badge()) === '松手即可上身', await badge());
check(
  '舞台落点高亮与提示出现',
  (await page.locator('.stage.is-drop').count()) === 1 &&
    (await page.locator('.drop-veil.is-active').count()) === 1 &&
    (await page.textContent('.drop-badge'))?.includes('松手'),
);
await shot('02-dragging-near-3d.png');
await page.mouse.up();
const fittingOk = await waitPhase('fitting', 2500);
check('松手进入 fitting 状态', fittingOk, `phase=${(await state())?.phase}`);
check('穿衣动画遮罩出现（非图片替换）', (await page.locator('.fit-veil').count()) === 1 && (await badge()) === '正在贴合…');
await shot('03-fitting-3d.png');
const wornTrench = await waitWorn('trench', 9000);
check('3D 穿衣动画结束进入 worn（风衣）', wornTrench, `phase=${(await state())?.phase} worn=${(await state())?.wornGarmentId}`);
check('衣柜卡片标记「已上身」', (await page.locator('.garment-card[data-garment="trench"].is-worn').count()) === 1);
check('信息卡同步为风衣', (await page.textContent('.info-card h3'))?.includes('风衣'));
const compareReady = await page
  .waitForSelector('.compare-card .ba-track', { timeout: 4000 })
  .then(() => true)
  .catch(() => false);
check('对比区生成 3D 试穿前后截图与滑块', compareReady && (await page.locator('.compare-card .frame-fill').count()) === 2);
check('「试穿后」标签为 3D 上身', (await page.textContent('.ba-tag-after'))?.includes('3D 上身'));
check('下载按钮已可用', !(await page.locator('.header-actions button:has-text("下载")').isDisabled()));
await sleep(500);
await shot('04-worn-trench-3d.png', { fullPage: true });

/* ============================== C. 拖到区域外 → 飞回原穿着 ============================== */
await dragCardToStage('shirt', { target: 'outside', hold: true });
s = await state();
check('拖到空白处：状态为 dragging 且未命中落点', s?.phase === 'dragging' && s?.near === false, `phase=${s?.phase} near=${s?.near}`);
await page.mouse.up();
await sleep(250);
s = await state();
check('区域外松手：保持原穿着风衣', s?.phase === 'worn' && s?.wornGarmentId === 'trench', `phase=${s?.phase} worn=${s?.wornGarmentId}`);
const returned = await waitState((ms) => window.__MIRRA_DEBUG__?.getState?.().held === false, null, 5000);
check('回位动画结束后舞台浮层与手持状态已清除', returned && (await page.locator('.drop-veil').count()) === 0, `held=${(await state())?.held}`);

/* ============================== D. 点击「试穿」+ 撤销 ============================== */
await page.locator('.garment-card[data-garment="dress"] .garment-fit').click();
await sleep(120);
check('点击试穿：进入 fitting', (await state())?.phase === 'fitting' || (await waitPhase('fitting', 1200)), `phase=${(await state())?.phase}`);
const wornDress = await waitWorn('dress', 9000);
check('吊带裙 3D 上身', wornDress, `phase=${(await state())?.phase} worn=${(await state())?.wornGarmentId}`);
check('当前衣服信息同步为吊带裙', (await page.textContent('.info-card h3'))?.includes('吊带'));
await sleep(500);
await shot('05-worn-dress-3d.png', { fullPage: true });
await page.locator('.header-actions button:has-text("撤销")').click();
const undoOk = await waitWorn('trench', 4000);
check('撤销回到上一套风衣', undoOk, `phase=${(await state())?.phase} worn=${(await state())?.wornGarmentId}`);

/* ============================== E. 直接拖动身上的 3D 衣服 ============================== */
await sleep(400);
const canvasBox = await page.locator('.stage canvas').boundingBox();
// 胸前位置：目标点 y=0.94，胸 y≈1.25，相机 fov30 / 距离 4.35 → 可视高度约 2.33 世界单位
const chestX = canvasBox.x + canvasBox.width * 0.5;
const chestY = canvasBox.y + canvasBox.height * 0.5 - canvasBox.height * 0.133;
await page.mouse.move(chestX, chestY);
await page.mouse.down();
for (let i = 1; i <= 10; i += 1) {
  await page.mouse.move(chestX - 26 * i, chestY + 2 * i);
  await sleep(28);
}
await sleep(320);
s = await state();
check(
  '射线拾取身上的风衣并开始拖动（拖离模特后 near=false）',
  s?.phase === 'dragging' && s?.dragGarmentId === 'trench' && s?.near === false && s?.held === true,
  `phase=${s?.phase} drag=${s?.dragGarmentId} near=${s?.near} held=${s?.held}`,
);
await shot('05b-drag-from-stage-3d.png');
for (let i = 1; i <= 10; i += 1) {
  await page.mouse.move(chestX - 260 + (260 * i) / 10, chestY + 20 - (20 * i) / 10);
  await sleep(28);
}
await sleep(520);
s = await state();
check('拖回模特身上重新命中落点', s?.phase === 'near-model' && s?.near === true, `phase=${s?.phase} near=${s?.near}`);
await page.mouse.up();
const reWorn = await waitWorn('trench', 9000);
check('松手后重新穿上风衣', reWorn, `phase=${(await state())?.phase}`);

/* ============================== F. 相机：旋转 / 缩放 / 重置 ============================== */
await sleep(500);
const cam0 = (await state())?.camera;
check('调试接口可读取相机轨道参数', !!cam0 && Math.abs(cam0.radius - 4.35) < 0.05, JSON.stringify(cam0 && { yaw: num(cam0.yaw), pitch: num(cam0.pitch), radius: num(cam0.radius) }));
// 在舞台左侧空白处按住拖动 → 旋转
const blankX = canvasBox.x + canvasBox.width * 0.14;
const blankY = canvasBox.y + canvasBox.height * 0.5;
await page.mouse.move(blankX, blankY);
await page.mouse.down();
for (let i = 1; i <= 10; i += 1) {
  await page.mouse.move(blankX + 12 * i, blankY - 3 * i);
  await sleep(24);
}
await page.mouse.up();
await sleep(750);
const cam1 = (await state())?.camera;
check('拖动空白处旋转视角（yaw / pitch 变化）', !!cam1 && Math.abs(cam1.yaw - cam0.yaw) > 0.35 && Math.abs(cam1.pitch - cam0.pitch) > 0.05, `yaw ${num(cam0.yaw)}→${num(cam1?.yaw)} pitch ${num(cam0.pitch)}→${num(cam1?.pitch)}`);
await shot('06-camera-orbit-3d.png');
// 滚轮缩放
await page.mouse.move(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.55);
await page.mouse.wheel(0, -420);
await sleep(800);
const cam2 = (await state())?.camera;
check('滚轮向前缩放（radius 变小并收敛）', !!cam2 && cam2.targetRadius < cam1.targetRadius - 0.8 && cam2.radius < cam1.radius - 0.4, `radius ${num(cam1?.radius)}→${num(cam2?.radius)} target=${num(cam2?.targetRadius)}`);
await shot('07-camera-zoom-3d.png');
// 重置视角
await page.locator('.stage-head-actions button:has-text("重置视角")').click();
await sleep(1000);
const cam3 = (await state())?.camera;
check(
  '重置视角恢复默认机位',
  !!cam3 && Math.abs(cam3.yaw) < 0.05 && Math.abs(cam3.pitch - 0.075) < 0.05 && Math.abs(cam3.radius - 4.35) < 0.1,
  `yaw=${num(cam3?.yaw)} pitch=${num(cam3?.pitch)} radius=${num(cam3?.radius)}`,
);

/* ============================== G. 其余 3D 服装依次上身 ============================== */
for (const id of ['cardigan', 'shirt']) {
  await page.locator(`.garment-card[data-garment="${id}"] .garment-fit`).click();
  const ok = await waitWorn(id, 9000);
  check(`快捷试穿：${id} 3D 上身`, ok, `phase=${(await state())?.phase} worn=${(await state())?.wornGarmentId}`);
  await sleep(600);
  await shot(`08-worn-${id}-3d.png`);
}
check('「再穿一次」不会重复触发动画', await (async () => {
  await page.locator('.garment-card[data-garment="shirt"] .garment-fit').click();
  await sleep(350);
  const st = await state();
  return st?.phase === 'worn' && st?.wornGarmentId === 'shirt';
})(), `phase=${(await state())?.phase}`);

/* ============================== H. 真人照片（示例照）→ 检测 → 试穿结果 ============================== */
await page.locator('.upload-actions button:has-text("用示例照片试试")').click();
await sleep(260);
check('上传后进入处理流程：显示步骤与进度', (await page.locator('.flow-steps').count()) === 1 && (await page.locator('.flow-progress').count()) === 1);
await shot('09-detecting.png', { fullPage: true });
const personOk = await page
  .waitForFunction(() => document.querySelector('.model-chip strong')?.textContent === '我的照片', null, { timeout: 15000 })
  .then(() => true)
  .catch(() => false);
check('人物检测完成并切换为真人模特', personOk && (await state())?.personActive === true);
const detectSummary = (await page.textContent('.detect-card p').catch(() => '')) ?? '';
const bodyRatio = Number(/体型比例 ([0-9.]+)/.exec(detectSummary)?.[1] ?? NaN);
check('展示人物检测摘要', detectSummary.includes('检测到 1 位人物'), detectSummary);
check('示例真人照的人体框比例合理（0.35–0.6）', bodyRatio >= 0.35 && bodyRatio <= 0.6, `bodyRatio=${bodyRatio}`);
check('3D 舞台保持挂载（真人照片作为 3D 立牌）', (await page.locator('.stage canvas').count()) === 1);
await sleep(600);
const personPixels = await sampleStage(page, [[0.5, 0.1], [0.5, 0.42]]);
check(
  '真人照片作为 3D 立牌正常显示（照片区域非黑块）',
  !!personPixels && personPixels[0].every((v) => v > 90) && personPixels[1].some((v) => v > 40),
  JSON.stringify(personPixels),
);
const resultOk = await page
  .waitForFunction(() => {
    const img = document.querySelector('.result-image img');
    return !!img && img.complete && img.naturalWidth > 50;
  }, null, { timeout: 15000 })
  .then(() => true)
  .catch(() => false);
check('真人试穿结果图已生成', resultOk);
check('结果标题对应当前衬衫', (await page.textContent('.result-head strong'))?.includes('衬衫'));
check('对比区切换为「真人结果」', (await page.textContent('.ba-tag-after'))?.includes('真人结果'));
check('三步流程全部完成', (await page.locator('.flow-step.step-done').count()) === 3, `${await page.locator('.flow-step.step-done').count()} 步`);
await sleep(500);
await shot('10-person-result.png', { fullPage: true });

/* 真人模式下换衣服 → 自动重跑 */
const firstResultSrc = await page.locator('.result-image img').getAttribute('src');
await page.locator('.garment-card[data-garment="cardigan"] .garment-fit').click();
const personWorn = await waitWorn('cardigan', 9000);
const rerunOk = await page
  .waitForFunction(
    (prev) => {
      const img = document.querySelector('.result-image img');
      const head = document.querySelector('.result-head strong')?.textContent ?? '';
      return !!img && img.getAttribute('src') !== prev && img.complete && head.includes('开衫');
    },
    firstResultSrc,
    { timeout: 15000 },
  )
  .then(() => true)
  .catch(() => false);
check('真人模式下换开衫：3D 上身并自动重跑试穿', personWorn && rerunOk, `worn=${(await state())?.wornGarmentId}`);

/* 故障演练 + 重试 */
await page.locator('.fault-switch').click();
await page.locator('.garment-card[data-garment="shirt"] .garment-fit').click();
const faultShown = await page.waitForSelector('.person-error', { timeout: 12000 }).then(() => true).catch(() => false);
check('故障演练：显示错误提示', faultShown && (await page.textContent('.person-error'))?.includes('故障演练'));
await shot('11-person-error.png', { fullPage: true });
await page.locator('.person-error button:has-text("重试")').click();
const retryPersonOk = await page
  .waitForFunction(() => {
    const head = document.querySelector('.result-head strong')?.textContent ?? '';
    return head.includes('衬衫') && !document.querySelector('.person-error');
  }, null, { timeout: 15000 })
  .then(() => true)
  .catch(() => false);
check('故障后重试生成成功', retryPersonOk);
if (await page.locator('.fault-switch input').isChecked()) await page.locator('.fault-switch').click();

/* 恢复默认模特 */
await page.locator('.person-meta-actions button:has-text("恢复默认模特")').click();
const restored = await waitState((ms) => window.__MIRRA_DEBUG__?.getState?.().personActive === false, null, 4000);
check('恢复默认 3D 模特', restored && (await page.textContent('.model-chip strong'))?.trim() === '林汐', `chip=${(await page.textContent('.model-chip strong'))?.trim()}`);
await sleep(400);

/* ============================== I. 非法文件校验 ============================== */
await page.setInputFiles('input[type=file]', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
await sleep(500);
check('上传非图片：给出校验错误提示', (await page.textContent('.upload-zone .person-error').catch(() => ''))?.includes('只支持 JPG / PNG / WebP'));
check('校验失败后仍为默认模特', (await state())?.personActive === false);
await shot('12-upload-error.png', { fullPage: true });

/* ============================== J. 保存 / 灵感册 / 下载 / 重置 ============================== */
await page.locator('.header-actions button:has-text("重置")').click();
const idleOk = await waitPhase('idle', 4000);
await sleep(400);
check('重置后回到「待试穿」且无穿着', idleOk && (await state())?.wornGarmentId === null && (await page.locator('.compare-empty').count()) === 1);
await page.locator('.garment-card[data-garment="trench"] .garment-fit').click();
const wornAgain = await waitWorn('trench', 9000);
await page.waitForSelector('.compare-card .ba-track', { timeout: 4000 }).catch(() => {});
check('重置后可再次上身风衣', wornAgain);
await sleep(500);
await page.locator('.header-actions button:has-text("保存")').click();
const savedToast = await page
  .waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent?.includes('灵感册')), null, { timeout: 5000 })
  .then(() => true)
  .catch(() => false);
check('保存造型到灵感册（3D 截图缩略图）', savedToast);
await page.locator('.header-actions button:has-text("灵感册")').click();
const drawerOpen = await page.waitForSelector('.drawer .look-item', { timeout: 3000 }).then(() => true).catch(() => false);
check('灵感册抽屉展示已保存造型', drawerOpen && (await page.locator('.drawer .look-item').count()) === 1);
await shot('13-lookbook.png');
const drawerDownload = page.waitForEvent('download', { timeout: 6000 });
await page.locator('.drawer .look-item button:has-text("下载")').click();
const dl1 = await drawerDownload.catch(() => null);
check('灵感册可下载缩略图', !!dl1 && dl1.suggestedFilename().endsWith('.jpg'), dl1?.suggestedFilename() ?? 'no download');
await page.keyboard.press('Escape');
await sleep(300);
check('Esc 关闭灵感册', (await page.locator('.drawer').count()) === 0);

const downloadPromise = page.waitForEvent('download', { timeout: 8000 });
await page.locator('.header-actions button:has-text("下载")').click();
const dl = await downloadPromise.catch(() => null);
const dlPath = dl ? await dl.path() : null;
const dlSize = dlPath ? fs.statSync(dlPath).size : 0;
check(
  '下载 3D 试穿图（PNG，来自 Canvas 截图）',
  !!dl && dl.suggestedFilename().startsWith('mirra-3d-trench-') && dl.suggestedFilename().endsWith('.png') && dlSize > 20000,
  `${dl?.suggestedFilename() ?? 'no download'} · ${dlSize} bytes`,
);
if (dlPath) fs.copyFileSync(dlPath, path.join(OUT, 'downloaded-look.png'));
await page.locator('.header-actions button:has-text("重置")').click();
const idleEnd = await waitPhase('idle', 4000);
check('最后重置：状态归零', idleEnd && (await state())?.wornGarmentId === null);

/* ============================== K. 移动端：布局 + 触摸拖拽 + 旋转 / 缩放 ============================== */
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const m = await mobileCtx.newPage();
watchConsole(m, consoleErrors, 'mobile: ');
await m.goto(BASE, { waitUntil: 'domcontentloaded' });
await m.waitForSelector('.stage canvas', { timeout: 15000 });
const mModelOk = await m
  .waitForFunction(() => window.__MIRRA_DEBUG__?.getState?.().modelStatus === 'ready', null, { timeout: 25000 })
  .then(() => true)
  .catch(() => false);
check('移动端：3D 模特加载完成', mModelOk);
await sleep(600);
const mOverflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('移动端无横向溢出', mOverflow <= 1, `overflow=${mOverflow}px`);
await m.screenshot({ path: path.join(OUT, '14-mobile-initial.png'), fullPage: true });

// 滚动到「舞台上缘 + 风衣卡片」同时可见
await m.evaluate(() => {
  const card = document.querySelector('.garment-card[data-garment="trench"]');
  const top = card.getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, Math.max(0, top - window.innerHeight + 300));
});
await sleep(300);
const mBoxes = await m.evaluate(() => {
  const s = document.querySelector('.stage').getBoundingClientRect();
  const c = document.querySelector('.garment-card[data-garment="trench"] [data-drag-visual]').getBoundingClientRect();
  return { s: { x: s.x, y: s.y, w: s.width, h: s.height }, c: { x: c.x, y: c.y, w: c.width, h: c.height } };
});
const mStartX = mBoxes.c.x + mBoxes.c.w / 2;
const mStartY = Math.min(mBoxes.c.y + mBoxes.c.h / 2, 844 - 70);
const mEndX = mBoxes.s.x + mBoxes.s.w * 0.5;
const mEndY = Math.max(mBoxes.s.y + 60, Math.min(mBoxes.s.y + mBoxes.s.h * 0.45, 844 - 150));
const cdp = await mobileCtx.newCDPSession(m);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mStartX, y: mStartY }] });
for (let i = 1; i <= 18; i += 1) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: mStartX + ((mEndX - mStartX) * i) / 18, y: mStartY + ((mEndY - mStartY) * i) / 18 }],
  });
  await sleep(20);
}
await sleep(600);
const mDuring = await m.evaluate(() => window.__MIRRA_DEBUG__?.getState?.());
check('移动端触摸拖拽：命中 3D 落点（near-model）', mDuring?.phase === 'near-model' && mDuring?.near === true, `phase=${mDuring?.phase} near=${mDuring?.near}`);
check('移动端触摸拖拽：徽标提示松手', (await m.textContent('.state-badge span'))?.trim() === '松手即可上身');
await m.screenshot({ path: path.join(OUT, '15-mobile-dragging.png') });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const mWornOk = await m
  .waitForFunction(() => {
    const st = window.__MIRRA_DEBUG__?.getState?.();
    return st?.phase === 'worn' && st?.wornGarmentId === 'trench';
  }, null, { timeout: 9000 })
  .then(() => true)
  .catch(() => false);
check('移动端触摸拖拽：松手完成 3D 试穿', mWornOk, `phase=${(await m.evaluate(() => window.__MIRRA_DEBUG__?.getState?.().phase))}`);
await sleep(700);
await m.screenshot({ path: path.join(OUT, '16-mobile-worn.png'), fullPage: true });

// 移动端单指旋转（舞台空白处）+ 双指捏合缩放
await m.evaluate(() => window.scrollTo(0, 0));
await sleep(300);
const mCanvas = await m.locator('.stage canvas').boundingBox();
const mCam0 = await m.evaluate(() => window.__MIRRA_DEBUG__?.getState?.().camera);
const rx0 = mCanvas.x + mCanvas.width * 0.12;
const ry0 = mCanvas.y + mCanvas.height * 0.45;
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rx0, y: ry0 }] });
for (let i = 1; i <= 10; i += 1) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: rx0 + 7 * i, y: ry0 - 1.5 * i }] });
  await sleep(22);
}
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(750);
const mCam1 = await m.evaluate(() => window.__MIRRA_DEBUG__?.getState?.().camera);
check('移动端单指拖动旋转视角', !!mCam1 && Math.abs(mCam1.yaw - mCam0.yaw) > 0.15, `yaw ${num(mCam0?.yaw)}→${num(mCam1?.yaw)}`);

// 双指捏合：起点放在舞台左侧空白区域，避免按到衣服触发拖拽
const p1x = mCanvas.x + mCanvas.width * 0.1;
const p2x = mCanvas.x + mCanvas.width * 0.26;
const py = mCanvas.y + mCanvas.height * 0.4;
await cdp.send('Input.dispatchTouchEvent', {
  type: 'touchStart',
  touchPoints: [
    { x: p1x, y: py, id: 1 },
    { x: p2x, y: py, id: 2 },
  ],
});
for (let i = 1; i <= 10; i += 1) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: p1x - 4 * i, y: py, id: 1 },
      { x: p2x + 4 * i, y: py, id: 2 },
    ],
  });
  await sleep(24);
}
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(850);
const mCam2 = await m.evaluate(() => window.__MIRRA_DEBUG__?.getState?.().camera);
check(
  '移动端双指捏合缩放（拉开放大）',
  !!mCam2 && mCam2.targetRadius < mCam1.targetRadius - 0.5 && mCam2.radius < mCam1.radius - 0.3,
  `radius ${num(mCam1?.radius)}→${num(mCam2?.radius)} target=${num(mCam2?.targetRadius)}`,
);
await m.screenshot({ path: path.join(OUT, '17-mobile-zoom.png') });
await mobileCtx.close();

/* ============================== L. 异常恢复（独立页面） ============================== */
// L1. 3D 模特 GLB 加载失败 → 重试
const ctxModel = await browser.newContext({ viewport: { width: 1440, height: 940 } });
const pModel = await ctxModel.newPage();
const modelErrors = [];
watchConsole(pModel, modelErrors);
let blockModel = true;
await pModel.route('**/assets/models/model-linxi.glb', (route) => (blockModel ? route.abort() : route.continue()));
await pModel.goto(BASE, { waitUntil: 'domcontentloaded' });
const modelErrShown = await pModel.waitForSelector('.stage-error', { timeout: 20000 }).then(() => true).catch(() => false);
check('模特模型加载失败：舞台显示错误态与重试按钮', modelErrShown && (await pModel.textContent('.stage-error'))?.includes('3D 模特加载失败'));
await pModel.waitForTimeout(400);
await pModel.screenshot({ path: path.join(OUT, '18-model-error.png') });
blockModel = false;
await pModel.locator('.stage-error button:has-text("重新加载")').click();
const modelRecovered = await pModel
  .waitForFunction(() => {
    const st = window.__MIRRA_DEBUG__?.getState?.();
    return st?.modelStatus === 'ready' && !document.querySelector('.stage-error');
  }, null, { timeout: 25000 })
  .then(() => true)
  .catch(() => false);
check('点击「重新加载」后模特恢复', modelRecovered);
check('异常恢复页无脚本报错', modelErrors.length === 0, modelErrors.slice(0, 3).join(' | '));
await ctxModel.close();

// L2. 服装 GLB 加载失败 → 试穿 error 态 → 重试成功
const ctxGarment = await browser.newContext({ viewport: { width: 1440, height: 940 } });
const pGarment = await ctxGarment.newPage();
const garmentErrors = [];
watchConsole(pGarment, garmentErrors);
let blockDress = true;
await pGarment.route('**/assets/garments/dress.glb', (route) => (blockDress ? route.abort() : route.continue()));
await pGarment.goto(BASE, { waitUntil: 'domcontentloaded' });
await pGarment.waitForFunction(() => window.__MIRRA_DEBUG__?.getState?.().modelStatus === 'ready', null, { timeout: 25000 });
await pGarment.waitForTimeout(400);
await pGarment.locator('.garment-card[data-garment="dress"] .garment-fit').click();
const garmentErrShown = await pGarment.waitForSelector('.stage-error', { timeout: 8000 }).then(() => true).catch(() => false);
const gState = await pGarment.evaluate(() => window.__MIRRA_DEBUG__?.getState?.());
const gErrText = (await pGarment.textContent('.stage-error').catch(() => '')) ?? '';
check('服装 GLB 加载失败：进入 error 状态并提示模型加载失败', garmentErrShown && gState?.phase === 'error' && gErrText.includes('模型加载失败'), `phase=${gState?.phase} text=${gErrText.slice(0, 40)}`);
await pGarment.waitForTimeout(400);
await pGarment.screenshot({ path: path.join(OUT, '19-garment-error.png') });
blockDress = false;
await pGarment.locator('.stage-error button:has-text("重试")').click();
const garmentRecovered = await pGarment
  .waitForFunction(() => {
    const st = window.__MIRRA_DEBUG__?.getState?.();
    return st?.phase === 'worn' && st?.wornGarmentId === 'dress';
  }, null, { timeout: 12000 })
  .then(() => true)
  .catch(() => false);
check('点击「重试」后服装重新加载并成功上身', garmentRecovered);
check('服装异常页无脚本报错', garmentErrors.length === 0, garmentErrors.slice(0, 3).join(' | '));
await ctxGarment.close();

/* ============================== M. 控制台错误 ============================== */
check('主流程控制台无报错', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n==== ${results.length - failed.length}/${results.length} 项通过 ====`);
if (failed.length) {
  console.log('失败项：');
  for (const f of failed) console.log(' - ' + f.name);
  process.exit(1);
}
