// 关卡校验与求解：确认每关可解，并算出最少推动次数（星级依据）。
// 用法：node tools/verify-levels.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const levels = JSON.parse(fs.readFileSync(path.join(root, 'src/data/levels.json'), 'utf8'));
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function parse(raw) {
  const h = raw.map.length;
  const w = Math.max(...raw.map.map((r) => r.length));
  const walls = new Set();
  const targets = new Set();
  const crates = [];
  let player = -1;
  raw.map.forEach((line, y) => {
    for (let x = 0; x < w; x++) {
      const c = line[x] ?? ' ';
      const i = y * w + x;
      if (c === '#') walls.add(i);
      if (c === '.' || c === '*' || c === '+') targets.add(i);
      if (c === '$' || c === '*') crates.push(i);
      if (c === '@' || c === '+') player = i;
      if (!'# .$*@+'.includes(c)) throw new Error(`未知字符 "${c}"`);
    }
  });
  // 从玩家起点泛洪，得到关卡内部的所有可行走格子
  const floor = new Set();
  const stack = [player];
  while (stack.length) {
    const i = stack.pop();
    if (i < 0 || floor.has(i) || walls.has(i)) continue;
    floor.add(i);
    const x = i % w;
    const y = (i / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) stack.push(ny * w + nx);
    }
  }
  return { w, h, walls, targets, crates, player, floor };
}

function step(i, d, w, h) {
  const x = (i % w) + DIRS[d][0];
  const y = ((i / w) | 0) + DIRS[d][1];
  if (x < 0 || y < 0 || x >= w || y >= h) return -1;
  return y * w + x;
}

// 玩家不穿过箱子时能到达的所有格子
function reach(lv, crates, player) {
  const seen = new Set([player]);
  const stack = [player];
  while (stack.length) {
    const i = stack.pop();
    for (let d = 0; d < 4; d++) {
      const j = step(i, d, lv.w, lv.h);
      if (j < 0 || seen.has(j) || lv.walls.has(j) || crates.has(j)) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return seen;
}

// 最少推动次数：广度优先，状态 = 箱子布局 + 玩家所在连通区（用区内最小格号代表）
function minPushes(lv) {
  const key = (crates, player) => {
    const norm = Math.min(...reach(lv, crates, player));
    return [...crates].sort((a, b) => a - b).join(',') + '|' + norm;
  };
  const start = new Set(lv.crates);
  const q = [[start, lv.player, 0]];
  const seen = new Set([key(start, lv.player)]);
  let head = 0;
  while (head < q.length) {
    const [crates, player, n] = q[head++];
    if ([...crates].every((c) => lv.targets.has(c))) return n;
    const r = reach(lv, crates, player);
    for (const c of crates) {
      for (let d = 0; d < 4; d++) {
        const from = step(c, d ^ 1, lv.w, lv.h); // 要站到箱子的哪一侧
        const to = step(c, d, lv.w, lv.h);
        if (from < 0 || to < 0 || !r.has(from) || !lv.floor.has(to) || crates.has(to)) continue;
        const next = new Set(crates);
        next.delete(c);
        next.add(to);
        const k = key(next, c);
        if (seen.has(k)) continue;
        seen.add(k);
        q.push([next, c, n + 1]);
      }
    }
    if (q.length > 3000000) throw new Error('状态过多');
  }
  return -1;
}

const meta = [];
let failed = 0;
levels.forEach((raw, idx) => {
  const tag = `第 ${String(idx + 1).padStart(2)} 关「${raw.name}」`;
  try {
    const lv = parse(raw);
    if (lv.player < 0) throw new Error('没有玩家起点 @');
    if (lv.crates.length !== lv.targets.size) throw new Error(`箱子 ${lv.crates.length} 个，目标点 ${lv.targets.size} 个`);
    if (lv.crates.some((c) => !lv.floor.has(c))) throw new Error('有箱子不在可行走区域');
    if ([...lv.targets].some((t) => !lv.floor.has(t))) throw new Error('有目标点不在可行走区域');
    const t0 = Date.now();
    const pushes = minPushes(lv);
    if (pushes < 0) throw new Error('无解');
    meta.push({ minPushes: pushes });
    console.log(`${tag}  ${String(lv.w).padStart(2)}x${String(lv.h).padEnd(2)} 箱子 ${lv.crates.length}  最少推动 ${String(pushes).padStart(2)}  ${Date.now() - t0}ms`);
  } catch (e) {
    failed++;
    console.log(`${tag}  失败：${e.message}`);
    meta.push(null);
  }
});

if (failed) {
  console.log(`\n${failed} 关未通过校验`);
  process.exit(1);
}
fs.writeFileSync(path.join(root, 'src/data/level-meta.json'), JSON.stringify(meta) + '\n');
console.log('\n全部可解，已写入 src/data/level-meta.json');
