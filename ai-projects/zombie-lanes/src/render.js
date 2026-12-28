const C = require('./config');

const PAL = {
  walk: '#87976c',
  curb: '#71815a',
  road: '#4b5059',
  edge: '#e8e3d5',
  dash: '#f1c84b',
  crack: '#3a3e47',
  rubble: ['#6c7b58', '#9a9484', '#5f6d4e'],
  ink: '#fff8e7',
  panel: 'rgba(20,22,28,0.58)',
  hp: '#e5484d'
};

const ZOMBIE = {
  walker: { skin: '#8fbf5a', shirt: '#7c6a8e', pants: '#4a4033', hair: '#3f4a2a' },
  runner: { skin: '#b9d66e', shirt: '#a8574a', pants: '#3e3a45', hair: '#5a3b2e' },
  brute: { skin: '#6f9f45', shirt: '#55607a', pants: '#35313b', hair: '#2e3620' }
};

// 每把枪的枪口离握把多远，画枪口火光用
const GUN_TIP = { pistol: -15, rifle: -33, shotgun: -31, laser: -29, flamer: -25 };
const FONT = '"PingFang SC","Microsoft YaHei",sans-serif';

function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const roadW = C.W - C.ROAD_INSET * 2;
  const laneW = roadW / C.LANES;
  let k = 1; // 设计坐标 → 画布物理像素

  // 路面裂缝和路边碎石的位置固定不变，只跟着地面一起滚动
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const cracks = [];
  const rubble = [];
  for (let i = 0; i < 28; i++) cracks.push({ x: C.ROAD_INSET + 6 + rnd() * (roadW - 12), fy: rnd(), len: 12 + rnd() * 26, a: rnd() * Math.PI });
  for (let i = 0; i < 22; i++) {
    const w = 10 + rnd() * 20;
    const left = rnd() < 0.5;
    rubble.push({ x: left ? 3 + rnd() * (C.ROAD_INSET - w - 6) : C.W - C.ROAD_INSET + 3 + rnd() * (C.ROAD_INSET - w - 6), fy: rnd(), w, h: 8 + rnd() * 18, c: PAL.rubble[(rnd() * 3) | 0] });
  }

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function oval(x, y, rx, ry) {
    ctx.beginPath();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.restore();
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || 'bold') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, size / 7);
    ctx.strokeStyle = 'rgba(16,18,24,0.75)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function fit(size) {
    k = (size.width / C.W) * size.dpr;
    canvas.width = Math.round(size.width * size.dpr);
    canvas.height = Math.round(size.height * size.dpr);
  }

  // ---------- 场景 ----------

  function drawRoad(g) {
    const H = g.H;
    const tile = Math.max(720, H + 80);
    ctx.fillStyle = PAL.walk;
    ctx.fillRect(-10, -10, C.W + 20, H + 20);
    for (const r of rubble) {
      const y0 = (r.fy * tile + g.roadOffset) % tile - 30;
      for (const y of [y0, y0 - tile]) {
        if (y < -40 || y > H + 40) continue;
        ctx.fillStyle = r.c;
        ctx.fillRect(r.x, y, r.w, r.h);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(r.x, y + r.h - 3, r.w, 3);
      }
    }
    ctx.fillStyle = PAL.curb;
    ctx.fillRect(C.ROAD_INSET - 5, -10, 5, H + 20);
    ctx.fillRect(C.W - C.ROAD_INSET, -10, 5, H + 20);
    ctx.fillStyle = PAL.road;
    ctx.fillRect(C.ROAD_INSET, -10, roadW, H + 20);
    ctx.fillStyle = PAL.edge;
    ctx.fillRect(C.ROAD_INSET + 3, -10, 3, H + 20);
    ctx.fillRect(C.W - C.ROAD_INSET - 6, -10, 3, H + 20);
    ctx.fillStyle = PAL.dash;
    for (let i = 1; i < C.LANES; i++) {
      const x = C.ROAD_INSET + laneW * i;
      for (let y = -48 + g.roadOffset; y < H; y += 48) ctx.fillRect(x - 2, y, 4, 26);
    }
    ctx.strokeStyle = PAL.crack;
    ctx.lineWidth = 2;
    for (const c of cracks) {
      const y0 = (c.fy * tile + g.roadOffset) % tile - 30;
      for (const y of [y0, y0 - tile]) {
        if (y < -50 || y > H + 50) continue;
        ctx.beginPath();
        ctx.moveTo(c.x, y);
        ctx.lineTo(c.x + Math.cos(c.a) * c.len, y + Math.sin(c.a) * c.len);
        ctx.stroke();
      }
    }
  }

  // ---------- 主角与武器 ----------

  // 从握把 (x, y) 往上画一把枪
  function drawGun(kind, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (kind === 'pistol') {
      ctx.fillStyle = '#2f333c';
      rr(-3, -15, 6, 15, 2);
      ctx.fill();
    } else if (kind === 'rifle') {
      ctx.fillStyle = '#8b5a2b';
      rr(-5, -14, 10, 14, 2);
      ctx.fill();
      ctx.fillStyle = '#2f333c';
      ctx.fillRect(-2.5, -33, 5, 30);
      ctx.fillRect(-8, -8, 5, 9);
    } else if (kind === 'shotgun') {
      ctx.fillStyle = '#5b3a21';
      rr(-4, -16, 8, 16, 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f4a';
      rr(-5, -31, 10, 17, 3);
      ctx.fill();
      ctx.fillStyle = '#b8894a';
      ctx.fillRect(-5, -19, 10, 3);
    } else if (kind === 'laser') {
      ctx.fillStyle = '#1f6f86';
      rr(-5, -29, 10, 29, 4);
      ctx.fill();
      ctx.fillStyle = '#62e6ff';
      ctx.fillRect(-1.5, -28, 3, 26);
    } else if (kind === 'flamer') {
      ctx.fillStyle = '#7a3b1e';
      rr(-4, -23, 8, 23, 2);
      ctx.fill();
      ctx.fillStyle = '#d9a441';
      circle(9, -8, 7);
      ctx.fill();
      ctx.fillStyle = '#2f333c';
      circle(0, -25, 6);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMuzzle(kind, x, y) {
    if (kind === 'flamer') {
      ctx.fillStyle = '#ffb067';
      circle(x, y - 3, 3 + Math.random() * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = kind === 'laser' ? 'rgba(98,230,255,0.85)' : 'rgba(255,224,138,0.92)';
    const r = kind === 'laser' ? 9 : 12;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random();
      const d = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawHero(g) {
    const h = g.hero;
    const y = g.heroY;
    const run = Math.sin(g.time * 16);
    const blink = h.inv > 0 && g.phase === 'playing' && Math.floor(g.time * 20) % 2 === 0;
    if (blink) return;
    const liftA = Math.max(0, run) * 6;
    const liftB = Math.max(0, -run) * 6;
    const gy = -64 + h.recoil * 3;

    ctx.save();
    ctx.translate(h.x, y);
    ctx.scale(1.45, 1.45);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    oval(0, 1, 21, 6);
    ctx.fill();

    // 枪举在右手外侧，这样换了武器一眼能看出来
    drawGun(h.weapon, 11, gy, 1);

    ctx.fillStyle = '#3d4452';
    rr(-12, -28, 10, 28 - liftA, 4);
    ctx.fill();
    rr(2, -28, 10, 28 - liftB, 4);
    ctx.fill();
    ctx.fillStyle = '#262a33';
    ctx.fillRect(-12, -6 - liftA, 10, 6);
    ctx.fillRect(2, -6 - liftB, 10, 6);

    ctx.fillStyle = '#e2892e';
    rr(-15, -58, 30, 34, 8);
    ctx.fill();

    ctx.fillStyle = '#7a5633';
    rr(-11, -54, 22, 25, 6);
    ctx.fill();
    ctx.fillStyle = '#9a7147';
    ctx.fillRect(-6, -52, 2, 21);
    ctx.fillRect(4, -52, 2, 21);

    if (h.armor > 0) {
      ctx.fillStyle = '#59636f';
      rr(-14, -53, 28, 25, 6);
      ctx.fill();
      ctx.fillStyle = '#7c8899';
      ctx.fillRect(-1, -51, 2, 21);
      ctx.fillRect(-12, -45, 24, 2);
    }

    ctx.fillStyle = '#c4711f';
    circle(-17, -53, 7);
    ctx.fill();
    circle(17, -53, 7);
    ctx.fill();

    ctx.strokeStyle = '#c4711f';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -53);
    ctx.lineTo(6, gy + 5);
    ctx.moveTo(17, -53);
    ctx.lineTo(12, gy + 2);
    ctx.stroke();
    ctx.fillStyle = '#f0c9a0';
    circle(6, gy + 5, 3.5);
    ctx.fill();
    circle(12, gy + 2, 3.5);
    ctx.fill();

    ctx.fillStyle = '#3f86ad';
    circle(0, -70, 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    circle(-3.5, -73.5, 5);
    ctx.fill();
    ctx.fillStyle = '#2c6384';
    ctx.fillRect(-11, -63, 22, 3);

    if (h.shield > 0) {
      ctx.strokeStyle = 'rgba(98,230,255,0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -g.time * 30;
      circle(0, -38, 36);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(98,230,255,0.12)';
      ctx.fill();
    }

    if (h.muzzle > 0) drawMuzzle(h.weapon, 11, gy + GUN_TIP[h.weapon]);
    ctx.restore();
  }

  // ---------- 僵尸 ----------

  function drawZombie(g, z) {
    const c = ZOMBIE[z.type];
    const sway = Math.sin(z.t * 7) * 3;
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.scale((z.w / 34) * 1.4, (z.w / 34) * 1.4);

    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    oval(0, 29, 16, 5);
    ctx.fill();

    ctx.fillStyle = c.pants;
    rr(-10 + sway, 12, 8, 17, 3);
    ctx.fill();
    rr(2 - sway, 12, 8, 17, 3);
    ctx.fill();

    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-17 + sway, 19);
    ctx.moveTo(12, -6);
    ctx.lineTo(17 - sway, 19);
    ctx.stroke();

    ctx.fillStyle = c.shirt;
    rr(-13, -12, 26, 27, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(-13, 9);
    ctx.lineTo(-7, 15);
    ctx.lineTo(-1, 9);
    ctx.lineTo(5, 15);
    ctx.lineTo(13, 9);
    ctx.lineTo(13, 15);
    ctx.lineTo(-13, 15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c.skin;
    circle(0, -20, 11);
    ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.arc(0, -20, 11, Math.PI, 0);
    ctx.lineTo(6, -24);
    ctx.lineTo(-2, -21);
    ctx.lineTo(-8, -25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    circle(-4, -19, 3);
    ctx.fill();
    circle(4, -19, 3);
    ctx.fill();
    ctx.fillStyle = '#1c1d22';
    circle(-4, -18.5, 1.4);
    ctx.fill();
    circle(4, -18.5, 1.4);
    ctx.fill();
    rr(-3.5, -14, 7, 3.5, 1);
    ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.fillRect(-2.5, -14, 2, 1.5);
    ctx.fillRect(1, -14, 2, 1.5);

    if (z.hitT > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      rr(-17, -32, 34, 62, 10);
      ctx.fill();
    }
    ctx.restore();

    if (z.hp < z.maxHp) {
      const w = z.w * 0.8;
      ctx.fillStyle = 'rgba(16,18,24,0.7)';
      rr(z.x - w / 2, z.y - z.h / 2 - 9, w, 4, 2);
      ctx.fill();
      ctx.fillStyle = '#9be37a';
      rr(z.x - w / 2, z.y - z.h / 2 - 9, (w * z.hp) / z.maxHp, 4, 2);
      ctx.fill();
    }
  }

  // ---------- 道具与子弹 ----------

  function drawItem(g, it) {
    const x = C.ROAD_INSET + laneW * (it.lane + 0.5);
    const y = it.y + Math.sin(it.t * 3) * 3;
    const pulse = 0.35 + Math.sin(it.t * 5) * 0.2;
    ctx.save();
    ctx.translate(x, y);

    ctx.strokeStyle = 'rgba(255,233,168,' + pulse.toFixed(2) + ')';
    ctx.lineWidth = 2;
    circle(0, 0, 24 + Math.sin(it.t * 5) * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    oval(0, 18, 18, 5);
    ctx.fill();

    const gear = C.GEAR[it.kind];
    ctx.fillStyle = gear ? '#d8d2c2' : '#a9713a';
    rr(-18, -16, 36, 32, 5);
    ctx.fill();
    ctx.strokeStyle = gear ? '#9a9383' : '#7a4d24';
    ctx.lineWidth = 2;
    rr(-18, -16, 36, 32, 5);
    ctx.stroke();

    if (gear) {
      if (it.kind === 'vest') {
        ctx.fillStyle = '#59636f';
        rr(-9, -10, 18, 20, 4);
        ctx.fill();
        ctx.fillStyle = '#c8d0dc';
        ctx.fillRect(-1.5, -8, 3, 16);
      } else if (it.kind === 'shield') {
        ctx.fillStyle = '#1f6f86';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(10, -7);
        ctx.lineTo(9, 4);
        ctx.lineTo(0, 11);
        ctx.lineTo(-9, 4);
        ctx.lineTo(-10, -7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#62e6ff';
        ctx.fillRect(-1.5, -7, 3, 14);
      } else {
        ctx.fillStyle = '#e5484d';
        ctx.fillRect(-9, -3, 18, 6);
        ctx.fillRect(-3, -9, 6, 18);
      }
    } else {
      ctx.fillStyle = '#7a4d24';
      ctx.fillRect(-18, -2, 36, 3);
      drawGun(it.kind, 0, 13, 0.62);
    }

    ctx.restore();
    const label = gear ? gear.name : C.WEAPONS[it.kind].name;
    text(label, x, y - 28, 12, PAL.ink);
  }

  function drawBullets(g) {
    for (const b of g.bullets) {
      if (b.kind === 'flamer') {
        const p = b.travel / b.range;
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = b.color;
        circle(b.x, b.y, b.size + p * 7);
        ctx.fill();
        ctx.fillStyle = '#ffd36b';
        circle(b.x, b.y, (b.size + p * 7) * 0.5);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (b.kind === 'laser') {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.size + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x, b.y + b.len);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = b.color;
        rr(b.x - b.size / 2, b.y, b.size, b.len, b.size / 2);
        ctx.fill();
      }
    }
  }

  function drawFx(g) {
    for (const p of g.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      circle(p.x, p.y, p.size);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of g.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.max) * 2);
      text(t.text, t.x, t.y, 14, t.color);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 界面 ----------

  function drawHud(g) {
    const h = g.hero;
    ctx.fillStyle = PAL.panel;
    rr(10, 14, 150, 14, 7);
    ctx.fill();
    const seg = 146 / C.HERO.maxHp;
    ctx.fillStyle = PAL.hp;
    for (let i = 0; i < h.hp; i++) {
      rr(12 + i * seg, 16, seg - 2, 10, 4);
      ctx.fill();
    }
    let x = 12;
    if (h.armor > 0) {
      text('护甲 ' + h.armor, x, 42, 11, '#c8d0dc', 'left');
      ctx.font = 'bold 11px ' + FONT;
      x += ctx.measureText('护甲 ' + h.armor).width + 14;
    }
    if (h.shield > 0) {
      text('护盾 ' + h.shield, x, 42, 11, '#62e6ff', 'left');
    }

    text('第 ' + Math.max(1, g.wave) + ' 波', 262, 21, 13, PAL.ink, 'right');
    text(String(g.score), 262, 44, 24, PAL.ink, 'right');
    text('最高 ' + g.best, 262, 63, 11, '#cfc9b8', 'right');

    const w = C.WEAPONS[h.weapon];
    ctx.fillStyle = PAL.panel;
    rr(C.W / 2 - 62, g.H - 44, 124, 28, 14);
    ctx.fill();
    text(w.name + '  ' + (isFinite(h.ammo) ? h.ammo : '∞'), C.W / 2, g.H - 30, 14, w.color);
    if (isFinite(h.ammo)) {
      ctx.fillStyle = w.color;
      rr(C.W / 2 - 56, g.H - 21, (112 * h.ammo) / w.ammo, 3, 1.5);
      ctx.fill();
    }
  }

  function drawOverlays(g) {
    const cx = C.W / 2;
    if (g.bannerT > 0) {
      const pop = 1 + Math.max(0, (g.bannerT - 1.3) / 0.2) * 0.25;
      ctx.globalAlpha = Math.min(1, g.bannerT / 0.4);
      text('第 ' + g.wave + ' 波', cx, g.H * 0.3, Math.round(34 * pop), PAL.ink);
      ctx.globalAlpha = 1;
    }
    if (g.phase === 'title') {
      ctx.fillStyle = 'rgba(16,18,24,0.5)';
      ctx.fillRect(0, 0, C.W, g.H);
      text('三路突围', cx, g.H * 0.3, 44, '#f1c84b');
      text('左右滑动换道，撞上道具就换装备', cx, g.H * 0.38, 14, PAL.ink);
      text('别让僵尸从你身边溜过去', cx, g.H * 0.415, 14, '#cfc9b8');
      if (Math.floor(g.time * 2) % 2 === 0) text('点击屏幕开始', cx, g.H * 0.56, 18, PAL.ink);
    } else if (g.phase === 'over') {
      ctx.fillStyle = 'rgba(90,18,22,0.55)';
      ctx.fillRect(0, 0, C.W, g.H);
      text('你被围住了', cx, g.H * 0.32, 36, PAL.ink);
      text('本局得分  ' + g.score, cx, g.H * 0.4, 20, '#f1c84b');
      text(g.newBest ? '新纪录！' : '最高纪录  ' + g.best, cx, g.H * 0.45, 15, g.newBest ? '#9be37a' : '#cfc9b8');
      if (g.time - g.overAt > 0.8 && Math.floor(g.time * 2) % 2 === 0) {
        text('点击屏幕再来一局', cx, g.H * 0.56, 17, PAL.ink);
      }
    }
  }

  function draw(g) {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const H = g.H;
    let sx = 0;
    let sy = 0;
    if (g.shake > 0) {
      sx = (Math.random() - 0.5) * g.shake;
      sy = (Math.random() - 0.5) * g.shake;
    }
    ctx.save();
    ctx.translate(sx, sy);
    drawRoad(g);
    for (const it of g.items) drawItem(g, it);
    const sorted = g.zombies.slice().sort((a, b) => a.y - b.y);
    for (const z of sorted) drawZombie(g, z);
    drawHero(g);
    drawBullets(g);
    ctx.restore();
    drawFx(g);
    if (g.flash > 0) {
      ctx.fillStyle = 'rgba(229,72,77,' + (g.flash * 0.4).toFixed(3) + ')';
      ctx.fillRect(0, 0, C.W, H);
    }
    drawHud(g);
    drawOverlays(g);
  }

  return { fit, draw };
}

module.exports = { createRenderer };
