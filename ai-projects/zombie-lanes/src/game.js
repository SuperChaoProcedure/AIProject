const C = require('./config');

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// 武器和防具都在这张表里抽，重复的项权重更高
const ITEM_KINDS = ['rifle', 'rifle', 'shotgun', 'laser', 'flamer', 'vest', 'vest', 'shield', 'medkit'];

class Game {
  constructor(height) {
    this.roadLeft = C.ROAD_INSET;
    this.laneW = (C.W - C.ROAD_INSET * 2) / C.LANES;
    this.best = 0;
    this.resize(height);
    this.reset();
    this.phase = 'title'; // title | playing | over
  }

  resize(h) {
    this.H = h;
    this.heroY = h * C.HERO_Y;
  }

  laneX(i) {
    return this.roadLeft + this.laneW * (i + 0.5);
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.wave = 0;
    this.toSpawn = 0;
    this.spawnGap = 1;
    this.spawnT = 0;
    this.interT = 0;
    this.bannerT = 0;
    this.itemT = 3.2;
    this.cleared = false;
    this.nextId = 1;
    this.shake = 0;
    this.flash = 0;
    this.roadOffset = 0;
    this.bullets = [];
    this.zombies = [];
    this.items = [];
    this.particles = [];
    this.texts = [];
    // fx 是给外壳的瞬时事件：hurt / pickup / over
    this.fx = [];
    this.hero = {
      lane: 1,
      x: this.laneX(1),
      fromX: this.laneX(1),
      t: 1,
      hp: C.HERO.maxHp,
      armor: 0,
      shield: 0,
      weapon: 'pistol',
      ammo: Infinity,
      fireCd: 0.3,
      inv: 0,
      muzzle: 0,
      recoil: 0
    };
  }

  start() {
    this.reset();
    this.phase = 'playing';
    this.startWave(1);
  }

  confirm() {
    if (this.phase === 'playing') return;
    // 刚结束时留一点缓冲，免得连点直接重开
    if (this.phase === 'over' && this.time - this.overAt < 0.8) return;
    this.start();
  }

  moveLane(dir) {
    if (this.phase !== 'playing') return;
    const h = this.hero;
    const target = clamp(h.lane + dir, 0, C.LANES - 1);
    if (target === h.lane) return;
    h.fromX = h.x;
    h.lane = target;
    h.t = 0;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.roadOffset = (this.roadOffset + C.SCROLL * dt) % 48;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.updateParticles(dt);

    const h = this.hero;
    h.inv = Math.max(0, h.inv - dt);
    h.muzzle = Math.max(0, h.muzzle - dt);
    h.recoil = Math.max(0, h.recoil - dt * 10);
    if (h.t < 1) {
      h.t = Math.min(1, h.t + dt / C.LANE_TIME);
      const e = 1 - (1 - h.t) * (1 - h.t);
      h.x = h.fromX + (this.laneX(h.lane) - h.fromX) * e;
    }

    if (this.phase !== 'playing') return;

    h.fireCd -= dt;
    while (h.fireCd <= 0) {
      this.fire();
      h.fireCd += C.WEAPONS[h.weapon].rate;
    }
    this.updateBullets(dt);
    this.updateZombies(dt);
    this.updateItems(dt);
    this.updateWaves(dt);
  }

  // ---------- 射击 ----------

  fire() {
    const h = this.hero;
    if (h.ammo <= 0) {
      h.weapon = 'pistol';
      h.ammo = Infinity;
      this.addText(h.x, this.heroY - 132, '弹药耗尽，换回手枪', '#d9d4c7');
      return;
    }
    const w = C.WEAPONS[h.weapon];
    h.ammo -= 1;
    h.muzzle = 0.06;
    h.recoil = 1;
    for (let i = 0; i < w.count; i++) {
      this.bullets.push({
        x: h.x + 16 + rand(-3, 3), // 从右手枪口（设计坐标右偏 16）出发
        y: this.heroY - 114,
        vx: rand(-0.5, 0.5) * w.spread,
        vy: -w.speed,
        dmg: w.dmg,
        kind: h.weapon,
        color: w.color,
        size: w.size,
        len: w.len,
        pierce: w.pierce,
        range: w.range || 0,
        travel: 0,
        hit: [],
        dead: false
      });
    }
  }

  updateBullets(dt) {
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.travel += -b.vy * dt;
      if (b.y < -b.len - 10 || (b.range && b.travel > b.range)) b.dead = true;
    }
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const z of this.zombies) {
        if (z.dead || b.hit.indexOf(z.id) >= 0) continue;
        const reachX = z.w / 2 + b.size;
        const top = z.y - z.h / 2;
        const bottom = z.y + z.h / 2;
        if (Math.abs(b.x - z.x) < reachX && b.y - b.len < bottom && b.y + b.size > top) {
          b.hit.push(z.id);
          if (b.pierce <= 1) b.dead = true;
          this.hitZombie(z, b.dmg);
        }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
  }

  hitZombie(z, dmg) {
    z.hp -= dmg;
    z.hitT = 0.1;
    if (z.hp <= 0) this.killZombie(z);
  }

  killZombie(z) {
    z.dead = true;
    this.kills += 1;
    this.score += z.score;
    this.addText(z.x, z.y - z.h / 2 - 6, '+' + z.score, '#ffe9a8');
    this.burst(z.x, z.y, '#8fbf5a', z.type === 'brute' ? 18 : 10, 150);
    this.shake = Math.max(this.shake, z.type === 'brute' ? 5 : 2.5);
  }

  // ---------- 僵尸 ----------

  updateZombies(dt) {
    const h = this.hero;
    for (const z of this.zombies) {
      z.t += dt;
      z.hitT = Math.max(0, z.hitT - dt);
      z.x = this.laneX(z.lane) + Math.sin(z.t * 4) * (z.type === 'brute' ? 1.5 : 3.5);
      // 主角换到别的车道后松手，让它继续往前走，否则主角隔着车道打不到它却一直挨打
      if (z.attack && Math.abs(z.x - h.x) < this.laneW * 0.6) {
        z.attackCd -= dt;
        if (z.attackCd <= 0) {
          z.attackCd = C.ATTACK_GAP;
          this.hurtHero(z.dmg);
        }
        continue;
      }
      z.attack = false;
      z.y += z.speed * dt;
      const feet = z.y + z.h / 2;
      // 已经走到主角身后就不再拦下，直接算溜过去
      if (Math.abs(z.x - h.x) < this.laneW * 0.42 && feet >= this.heroY - 96 && feet <= this.heroY - 56) {
        // 撞上主角，停在跟前开打
        z.attack = true;
        z.y = this.heroY - 96 - z.h / 2;
        z.attackCd = 0.3;
      } else if (z.y > this.H + 10) {
        // 从别的车道溜过去，扣一点血
        z.dead = true;
        this.addText(z.x, this.H - 46, '突破防线', '#ff6b6b');
        this.hurtHero(1);
      }
    }
    this.zombies = this.zombies.filter((z) => !z.dead);
  }

  spawnZombie() {
    let type = 'walker';
    const r = Math.random();
    if (this.wave >= 3 && r < 0.14) type = 'brute';
    else if (this.wave >= 2 && r < 0.42) type = 'runner';
    const def = C.ZOMBIES[type];
    // 连续两只不刷在同一道
    let lane = (Math.random() * C.LANES) | 0;
    if (lane === this.lastLane) lane = (lane + 1 + ((Math.random() * (C.LANES - 1)) | 0)) % C.LANES;
    this.lastLane = lane;
    const hp = Math.ceil(def.hp * (1 + (this.wave - 1) * 0.2));
    this.zombies.push({
      id: this.nextId++,
      type,
      lane,
      x: this.laneX(lane),
      y: -def.h,
      hp,
      maxHp: hp,
      speed: rand(def.speed[0], def.speed[1]),
      w: def.w,
      h: def.h,
      t: Math.random() * 6,
      hitT: 0,
      attack: false,
      attackCd: 0,
      dmg: def.dmg,
      score: def.score,
      dead: false
    });
  }

  // ---------- 道具 ----------

  updateItems(dt) {
    const h = this.hero;
    this.itemT -= dt;
    if (this.itemT <= 0) {
      this.itemT = rand(5.5, 8.5);
      this.items.push({ kind: pick(ITEM_KINDS), lane: (Math.random() * C.LANES) | 0, y: -30, t: Math.random() * 6, dead: false });
    }
    const centerY = this.heroY - 56;
    for (const it of this.items) {
      it.t += dt;
      it.y += C.SCROLL * dt;
      if (Math.abs(this.laneX(it.lane) - h.x) < this.laneW * 0.4 && Math.abs(it.y - centerY) < 34) {
        it.dead = true;
        this.applyItem(it.kind);
      } else if (it.y > this.H + 30) {
        it.dead = true;
      }
    }
    this.items = this.items.filter((it) => !it.dead);
  }

  applyItem(kind) {
    const h = this.hero;
    const label = C.GEAR[kind] ? C.GEAR[kind].name : C.WEAPONS[kind].name;
    if (C.WEAPONS[kind]) {
      h.weapon = kind;
      h.ammo = C.WEAPONS[kind].ammo;
      h.fireCd = Math.min(h.fireCd, 0.05);
    } else if (kind === 'vest') {
      h.armor += C.GEAR.vest.armor;
    } else if (kind === 'shield') {
      h.shield += C.GEAR.shield.charges;
    } else if (kind === 'medkit') {
      h.hp = Math.min(C.HERO.maxHp, h.hp + C.GEAR.medkit.heal);
    }
    this.addText(h.x, this.heroY - 132, '拾取 ' + label, '#ffe9a8');
    this.burst(h.x, this.heroY - 40, '#ffe9a8', 12, 120);
    this.fx.push('pickup');
  }

  // ---------- 波次 ----------

  updateWaves(dt) {
    if (this.toSpawn > 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT += this.spawnGap;
        this.toSpawn -= 1;
        this.spawnZombie();
      }
      return;
    }
    if (this.zombies.length > 0) return;
    if (!this.cleared) {
      this.cleared = true;
      this.interT = 2.2;
      const bonus = this.wave * 20;
      this.score += bonus;
      this.addText(C.W / 2, this.H * 0.42, '第 ' + this.wave + ' 波清除 +' + bonus, '#9be37a');
    }
    this.interT -= dt;
    if (this.interT <= 0) this.startWave(this.wave + 1);
  }

  startWave(n) {
    this.wave = n;
    this.toSpawn = 4 + n * 3;
    this.spawnGap = Math.max(0.32, 1.15 - n * 0.08);
    this.spawnT = 0.5;
    this.bannerT = 1.5;
    this.cleared = false;
    this.lastLane = -1;
  }

  // ---------- 主角受伤 ----------

  hurtHero(n) {
    const h = this.hero;
    if (this.phase !== 'playing' || h.inv > 0) return;
    const y = this.heroY - 132;
    if (h.shield > 0) {
      h.shield -= 1;
      h.inv = 0.7;
      this.addText(h.x, y, '护盾抵挡', '#62e6ff');
      this.burst(h.x, this.heroY - 40, '#62e6ff', 12, 160);
      this.fx.push('pickup');
    } else if (h.armor > 0) {
      h.armor = Math.max(0, h.armor - n);
      h.inv = C.INVULN;
      this.addText(h.x, y, '护甲 -' + n, '#b9c2d0');
      this.fx.push('hurt');
    } else {
      h.hp -= n;
      h.inv = C.INVULN;
      this.addText(h.x, y, '-' + n, '#ff5c5c');
      this.fx.push('hurt');
    }
    this.flash = Math.max(this.flash, 0.6);
    this.shake = Math.max(this.shake, 7);
    if (h.hp <= 0) this.gameOver();
  }

  gameOver() {
    this.phase = 'over';
    this.newBest = this.score > this.best;
    if (this.newBest) this.best = this.score;
    this.overAt = this.time;
    this.fx.push('over');
  }

  // ---------- 特效 ----------

  addText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 0.9, max: 0.9 });
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.3, max: 0.7, size: 2 + Math.random() * 3, color });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 3 * dt;
      p.vy *= 1 - 3 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.y -= 30 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }
}

module.exports = Game;
