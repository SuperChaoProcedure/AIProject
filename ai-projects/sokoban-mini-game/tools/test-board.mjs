// 规则自测：对每一关乱走几千步，随时撤销、重开，检查棋盘状态始终自洽
// 用法：node tools/test-board.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = path.join(os.tmpdir(), 'sokoban-core-test.mjs');
await esbuild.build({
  stdin: {
    contents: "export * from './src/core/board'; export * from './src/core/level';",
    resolveDir: root,
  },
  bundle: true, format: 'esm', outfile: bundle, logLevel: 'silent',
});

const raw = JSON.parse(fs.readFileSync(path.join(root, 'src/data/levels.json'), 'utf8'));
const { parseLevel } = await import('file:///' + bundle.replace(/\\/g, '/'));
const { Board } = await import('file:///' + bundle.replace(/\\/g, '/'));

let seed = 20261225;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

const snapshot = (b) => [...b.crates].sort((x, y) => x - y).join(',') + '|' + b.player + '|' + b.moves + '|' + b.pushes;

let solvedCount = 0;
raw.forEach((r, idx) => {
  const lv = parseLevel(r, idx);
  const b = new Board(lv);
  const start = snapshot(b);
  for (let i = 0; i < 3000; i++) {
    const before = snapshot(b);
    const roll = rnd();
    if (roll < 0.15) {
      b.undo();
    } else if (roll < 0.18) {
      b.restart();
      assert.equal(snapshot(b), start, `第 ${idx + 1} 关重开后没有回到初始状态`);
    } else {
      const rec = b.tryMove(Math.floor(rnd() * 4));
      if (rec) {
        // 再撤销一步必须完全回到走之前的样子
        assert.ok(b.undo(), '刚走过一步，一定能撤销');
      }
      assert.equal(snapshot(b), before, `第 ${idx + 1} 关走一步再撤销后状态变了`);
      if (rec) b.tryMove(rec.dir);
    }
    assert.equal(b.crates.size, lv.crates.length, `第 ${idx + 1} 关箱子数量变了`);
    assert.ok(!b.crates.has(b.player), `第 ${idx + 1} 关玩家站到了箱子里`);
    assert.equal(b.moves, b.history.length, `第 ${idx + 1} 关步数和操作记录对不上`);
    assert.equal(b.pushes, b.history.filter((m) => m.pushed).length, `第 ${idx + 1} 关推动次数和操作记录对不上`);
    assert.ok(!b.solved || !b.deadlocked, `第 ${idx + 1} 关已通关却被判成死局`);
    if (b.solved) solvedCount++;
  }
  // 初始局面不能一上来就是死局
  b.restart();
  assert.ok(!b.deadlocked, `第 ${idx + 1} 关一开始就被判成死局`);
});

console.log(`通过：${raw.length} 关各乱走 3000 步，状态全部自洽（其中 ${solvedCount} 次走到通关）`);
