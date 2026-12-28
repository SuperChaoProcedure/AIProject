// 不开画面，用机器人跑几局，检查逻辑不会跑飞
const Game = require('../src/game');

const games = [];
for (let round = 0; round < 20; round++) {
  const g = new Game(812);
  g.start();
  const weapons = new Set(['pistol']);
  let seconds = 0;
  let maxWave = 1;
  for (let f = 0; f < 60 * 240 && g.phase === 'playing'; f++) {
    if (f % 24 === 0) {
      let target = null;
      for (const z of g.zombies) if (!target || z.y > target.y) target = z;
      if (target) {
        let guard = 0;
        while (g.hero.lane !== target.lane && guard++ < 3) g.moveLane(target.lane > g.hero.lane ? 1 : -1);
      }
    }
    g.update(1 / 60);
    seconds = f / 60;
    maxWave = g.wave;
    weapons.add(g.hero.weapon);
    check(g);
  }
  games.push({ score: g.score, kills: g.kills, seconds, maxWave, weapons, ended: g.phase === 'over' });
}

function check(g) {
  const h = g.hero;
  if (!Number.isFinite(h.x) || h.x < 0 || h.x > 375) throw new Error('hero.x out of range: ' + h.x);
  if (h.lane < 0 || h.lane > 2) throw new Error('hero.lane out of range: ' + h.lane);
  if (h.hp > 5 || h.armor < 0 || h.shield < 0) throw new Error('hero stats invalid');
  if (h.ammo < 0) throw new Error('negative ammo: ' + h.ammo);
  for (const b of g.bullets) if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) throw new Error('bullet NaN');
  if (g.bullets.length > 400 || g.particles.length > 600) throw new Error('entity leak: ' + g.bullets.length + ' / ' + g.particles.length);
}

const scores = games.map((x) => x.score);
const waves = games.map((x) => x.maxWave);
const allWeapons = new Set();
games.forEach((x) => x.weapons.forEach((w) => allWeapons.add(w)));

console.log('局数          ' + games.length);
console.log('得分 最低/最高  ' + Math.min(...scores) + ' / ' + Math.max(...scores));
console.log('存活 秒数 最短/最长 ' + Math.min(...games.map((x) => x.seconds)).toFixed(0) + ' / ' + Math.max(...games.map((x) => x.seconds)).toFixed(0));
console.log('到达波次 最低/最高 ' + Math.min(...waves) + ' / ' + Math.max(...waves));
console.log('240 秒内结束的局数 ' + games.filter((x) => x.ended).length);
console.log('机器人用过的武器  ' + [...allWeapons].join(', '));
if (Math.min(...scores) <= 0) throw new Error('有对局一分未得');
console.log('OK');
