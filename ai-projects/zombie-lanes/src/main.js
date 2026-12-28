const { createPlatform } = require('./platform');
const Game = require('./game');
const { createRenderer } = require('./render');

const BEST_KEY = 'zombie-lanes:best';
const DESIGN_W = 375;

function boot(platform) {
  const p = platform || createPlatform();
  const game = new Game(600);
  const view = createRenderer(p.canvas);
  let scale = 1; // 屏幕 CSS 像素 → 设计坐标

  function fit() {
    const s = p.size();
    scale = s.width / DESIGN_W;
    view.fit(s);
    game.resize(s.height / scale);
  }
  fit();
  p.onResize(fit);

  game.best = Number(p.get(BEST_KEY)) || 0;

  // 按下再抬起算一次操作：横向滑超过 22px 算滑动换道，否则按左右半屏换道
  let press = null;
  p.onDown((x, y) => {
    press = { x, y };
  });
  p.onUp((x, y) => {
    if (!press) return;
    const dx = x - press.x;
    press = null;
    if (game.phase !== 'playing') {
      game.confirm();
      return;
    }
    if (Math.abs(dx) > 22 * scale) game.moveLane(dx < 0 ? -1 : 1);
    else game.moveLane(x < p.size().width / 2 ? -1 : 1);
  });
  p.onKey((k) => {
    if (k === 'left' || k === 'right') game.moveLane(k === 'left' ? -1 : 1);
    else game.confirm();
  });

  let last = 0;
  function frame(ts) {
    const dt = last ? (ts - last) / 1000 : 0;
    last = ts;
    game.update(dt);
    view.draw(game);
    for (const fx of game.fx) {
      if (fx === 'over') p.set(BEST_KEY, game.best);
      else p.vibrate();
    }
    game.fx.length = 0;
    p.nextFrame(frame);
  }
  p.nextFrame(frame);

  // 网页预览用：地址带 ?demo=秒数 时自动开局并快进，方便截图检查
  if (typeof location !== 'undefined' && /[?&]demo=/.test(location.search)) {
    runDemo(game, Number(location.search.split('demo=')[1]) || 8);
  }
}

// 简单机器人：追着最靠下的僵尸换道
function runDemo(game, seconds) {
  game.start();
  for (let f = 0; f < seconds * 60; f++) {
    if (f % 24 === 0 && game.phase === 'playing') {
      let target = null;
      for (const z of game.zombies) if (!target || z.y > target.y) target = z;
      if (target) {
        let guard = 0;
        while (game.hero.lane !== target.lane && guard++ < 3) game.moveLane(target.lane > game.hero.lane ? 1 : -1);
      }
    }
    game.update(1 / 60);
  }
}

module.exports = { boot, runDemo };
