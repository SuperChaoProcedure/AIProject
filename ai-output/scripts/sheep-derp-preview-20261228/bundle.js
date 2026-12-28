(() => {
  // ../../../ai-projects/sokoban-mini-game/src/render/gfx.ts
  function rr(ctx, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + w - k, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + k);
    ctx.lineTo(x + w, y + h - k);
    ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
    ctx.lineTo(x + k, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - k);
    ctx.lineTo(x, y + k);
    ctx.quadraticCurveTo(x, y, x + k, y);
    ctx.closePath();
  }

  // ../../../ai-projects/sokoban-mini-game/src/render/pal.ts
  var C = {
    bgTop: "#FFF0F5",
    bgBottom: "#F9DCE6",
    blobA: "#FFDCE9",
    blobB: "#F6C9DC",
    blobC: "#FFE5D6",
    ink: "#4A303C",
    inkSoft: "#8C6B79",
    inkFaint: "#C9A7B6",
    card: "#FFFFFF",
    cardEdge: "#F0D7E1",
    shadow: "rgba(120,68,86,0.20)",
    floorA: "#FDECF0",
    floorB: "#F8DFE7",
    plinth: "#F1C7D6",
    wallTop: "#A5968A",
    wallTopLight: "#BDADA0",
    wallSide: "#77675B",
    // 木箱：外框木条 / 内嵌板 / 立面 的亮、中、暗三档，加上钉头和木纹配色
    crateWood: {
      frameTop: "#F4C98C",
      frame: "#DFA560",
      frameLow: "#BE8444",
      edge: "#A56C37",
      panelTop: "#E2AB66",
      panel: "#D0924B",
      sideTop: "#9C6837",
      side: "#875529",
      sideLow: "#6A421C",
      nailHi: "#FFF4D9",
      nailMid: "#D9A25C",
      nailLo: "#7A4A1D",
      seamDark: "rgba(92,46,12,0.58)",
      seamLight: "rgba(255,238,200,0.46)",
      grain: "116,62,20",
      glow: "rgba(120,68,86,0.20)"
    },
    // 归位态：薄荷绿玉箱，纹理层次和木箱一致
    crateJade: {
      frameTop: "#7BE2BE",
      frame: "#36B98F",
      frameLow: "#1F8364",
      edge: "#27A47E",
      panelTop: "#DCF5EC",
      panel: "#C1ECDD",
      sideTop: "#2C9F7E",
      side: "#1E8162",
      sideLow: "#15614A",
      nailHi: "#F4FFFA",
      nailMid: "#86DCC0",
      nailLo: "#14604A",
      seamDark: "rgba(16,90,66,0.50)",
      seamLight: "rgba(244,255,251,0.55)",
      grain: "18,96,70",
      glow: "rgba(39,164,126,0.60)"
    },
    accent: "#27A47E",
    accentDark: "#1E8162",
    accentSoft: "#DDF3EA",
    wool: "#FFFDF9",
    woolEdge: "#E6D7DE",
    woolCurl: "#DFCDD6",
    face: "#F7E6DC",
    blush: "#F5A6BA",
    scarf: "#E2644A",
    scarfDark: "#BF4D36",
    hoof: "#6E5352",
    gold: "#F2B53A",
    goldDark: "#D9951C"
  };

  // ../../../ai-projects/sokoban-mini-game/src/render/sprites.ts
  var Sprites = class {
    constructor(cell, k, mk2) {
      this.cell = cell;
      this.pad = Math.ceil(cell * 0.3);
      this.lift = Math.round(cell * 0.1);
      this.floorA = this.make(cell, cell, k, mk2, (g) => tile(g, cell, C.floorA));
      this.floorB = this.make(cell, cell, k, mk2, (g) => tile(g, cell, C.floorB));
      this.wall = this.make(cell, cell, k, mk2, (g) => wall(g, cell));
      this.crate = this.make(cell + this.pad, cell + this.pad, k, mk2, (g) => crate(g, cell, this.pad, false));
      this.crateOk = this.make(cell + this.pad, cell + this.pad, k, mk2, (g) => crate(g, cell, this.pad, true));
    }
    make(w, h, k, mk2, draw) {
      const c = mk2();
      c.width = Math.ceil(w * k);
      c.height = Math.ceil(h * k);
      const g = c.getContext("2d");
      g.scale(k, k);
      draw(g);
      return c;
    }
  };
  function tile(g, s, color) {
    rr(g, 1, 1, s - 2, s - 2, s * 0.1);
    g.fillStyle = color;
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.30)";
    rr(g, s * 0.14, 1.6, s * 0.72, 1.6, 0.8);
    g.fill();
    g.fillStyle = "rgba(140,80,105,0.08)";
    rr(g, s * 0.14, s - 3.4, s * 0.72, 1.6, 0.8);
    g.fill();
  }
  function wall(g, s) {
    const face = s - 3 - s * 0.18;
    rr(g, 1, 1 + s * 0.18, s - 2, s - 2 - s * 0.18, s * 0.08);
    g.fillStyle = C.wallSide;
    g.fill();
    const grad = g.createLinearGradient(0, 1, 0, 1 + face);
    grad.addColorStop(0, C.wallTopLight);
    grad.addColorStop(1, C.wallTop);
    rr(g, 1, 1, s - 2, face, s * 0.08);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = "rgba(60,45,35,0.20)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(2, 1 + face * 0.5);
    g.lineTo(s - 2, 1 + face * 0.5);
    g.moveTo(s * 0.5, 2);
    g.lineTo(s * 0.5, 1 + face * 0.5);
    g.moveTo(s * 0.25, 1 + face * 0.5);
    g.lineTo(s * 0.25, 1 + face - 1);
    g.moveTo(s * 0.75, 1 + face * 0.5);
    g.lineTo(s * 0.75, 1 + face - 1);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.22)";
    rr(g, s * 0.12, 1.8, s * 0.76, 1.4, 0.7);
    g.fill();
  }
  function roundPath(g, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    g.moveTo(x + k, y);
    g.lineTo(x + w - k, y);
    g.quadraticCurveTo(x + w, y, x + w, y + k);
    g.lineTo(x + w, y + h - k);
    g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
    g.lineTo(x + k, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - k);
    g.lineTo(x, y + k);
    g.quadraticCurveTo(x, y, x + k, y);
    g.closePath();
  }
  function grainH(g, x1, x2, y, amp, color, lw) {
    const n = Math.max(3, Math.round((x2 - x1) / (amp * 7 + 4)));
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x1, y);
    for (let i = 1; i <= n; i++) {
      const xa = x1 + (x2 - x1) * (i - 1) / n;
      const xb = x1 + (x2 - x1) * i / n;
      g.quadraticCurveTo((xa + xb) / 2, y + (i % 2 ? -amp : amp), xb, y);
    }
    g.stroke();
  }
  function grainV(g, y1, y2, x, amp, color, lw) {
    const n = Math.max(2, Math.round((y2 - y1) / (amp * 7 + 4)));
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x, y1);
    for (let i = 1; i <= n; i++) {
      const ya = y1 + (y2 - y1) * (i - 1) / n;
      const yb = y1 + (y2 - y1) * i / n;
      g.quadraticCurveTo(x + (i % 2 ? -amp : amp), (ya + yb) / 2, x, yb);
    }
    g.stroke();
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function crate(g, s, pad, done) {
    const P = done ? C.crateJade : C.crateWood;
    const x0 = pad / 2;
    const w = s - 6;
    const topH = s - 10 - s * 0.16;
    const sideH = s - 2 - topH;
    const xL = x0 + 3;
    const yT = x0;
    const rad = s * 0.1;
    const lw = Math.max(1, s * 0.024);
    g.save();
    g.shadowColor = P.glow;
    g.shadowBlur = done ? s * 0.3 : s * 0.12;
    g.shadowOffsetY = s * 0.1;
    rr(g, xL + 4, yT + 7, w - 4, topH + sideH - 5, s * 0.12);
    g.fillStyle = "rgba(120,68,86,0.28)";
    g.fill();
    g.restore();
    const sideY = yT + topH - 3;
    const sideBottom = sideY + sideH;
    const topEdgeY = yT + topH;
    const sh = sideBottom - topEdgeY;
    g.save();
    rr(g, xL, sideY, w, sideH, s * 0.07);
    g.clip();
    const sg = g.createLinearGradient(0, sideY, 0, sideBottom);
    sg.addColorStop(0, P.sideTop);
    sg.addColorStop(0.5, P.side);
    sg.addColorStop(1, P.sideLow);
    g.fillStyle = sg;
    g.fillRect(xL, sideY, w, sideH);
    const vlw = Math.max(1, s * 0.02);
    for (const k of [1, 2]) {
      const gx = xL + w * k / 3;
      g.strokeStyle = P.seamDark;
      g.lineWidth = vlw;
      g.beginPath();
      g.moveTo(gx, topEdgeY);
      g.lineTo(gx, sideBottom);
      g.stroke();
      g.strokeStyle = P.seamLight;
      g.lineWidth = vlw * 0.75;
      g.beginPath();
      g.moveTo(gx + vlw * 0.9, topEdgeY);
      g.lineTo(gx + vlw * 0.9, sideBottom);
      g.stroke();
    }
    for (const [f, a] of [[0.44, 0.28], [0.76, 0.18]]) {
      grainH(g, xL + w * 0.04, xL + w * 0.96, topEdgeY + sh * f, sh * 0.07, `rgba(${P.grain},${a})`, Math.max(0.8, s * 0.014));
    }
    let gg = g.createLinearGradient(0, topEdgeY, 0, topEdgeY + sh * 0.62);
    gg.addColorStop(0, "rgba(36,17,4,0.48)");
    gg.addColorStop(1, "rgba(36,17,4,0)");
    g.fillStyle = gg;
    g.fillRect(xL, topEdgeY, w, sh * 0.62);
    gg = g.createLinearGradient(0, sideBottom - sh * 0.46, 0, sideBottom);
    gg.addColorStop(0, "rgba(30,15,3,0)");
    gg.addColorStop(1, "rgba(30,15,3,0.36)");
    g.fillStyle = gg;
    g.fillRect(xL, sideBottom - sh * 0.46, w, sh * 0.46);
    g.restore();
    const inset = s * 0.13;
    const px = xL + inset;
    const py = yT + inset;
    const pw = w - inset * 2;
    const ph = topH - inset * 2;
    const prad = s * 0.04;
    g.save();
    rr(g, xL, yT, w, topH, rad);
    g.clip();
    const pg = g.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, P.panelTop);
    pg.addColorStop(1, P.panel);
    g.fillStyle = pg;
    g.fillRect(px, py, pw, ph);
    g.save();
    rr(g, px, py, pw, ph, prad);
    g.clip();
    const plankH = ph / 3;
    for (let k = 0; k < 3; k++) {
      const y0 = py + plankH * k;
      const bg = g.createLinearGradient(0, y0, 0, y0 + plankH);
      bg.addColorStop(0, "rgba(255,240,208,0.22)");
      bg.addColorStop(0.5, "rgba(255,240,208,0.02)");
      bg.addColorStop(1, "rgba(100,52,16,0.13)");
      g.fillStyle = bg;
      g.fillRect(px, y0, pw, plankH);
    }
    const rnd = rng(20261228);
    const glw = Math.max(0.8, s * 0.016);
    for (let k = 0; k < 3; k++) {
      const y0 = py + plankH * k;
      grainH(
        g,
        px + pw * (0.04 + rnd() * 0.1),
        px + pw * (0.84 + rnd() * 0.12),
        y0 + plankH * (0.32 + rnd() * 0.08),
        plankH * (0.07 + rnd() * 0.05),
        `rgba(${P.grain},${0.2 + rnd() * 0.12})`,
        glw
      );
      grainH(
        g,
        px + pw * (0.1 + rnd() * 0.14),
        px + pw * (0.72 + rnd() * 0.16),
        y0 + plankH * (0.62 + rnd() * 0.1),
        plankH * 0.06,
        "rgba(255,242,214,0.26)",
        glw * 0.9
      );
    }
    {
      const kx = px + pw * 0.71;
      const ky = py + plankH * 1.52;
      const kr = s * 0.03;
      g.strokeStyle = `rgba(${P.grain},0.36)`;
      g.lineWidth = Math.max(0.8, s * 0.012);
      g.beginPath();
      g.ellipse(kx, ky, kr * 1.6, kr, -0.22, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = `rgba(${P.grain},0.32)`;
      g.beginPath();
      g.ellipse(kx, ky, kr * 0.8, kr * 0.5, -0.22, 0, Math.PI * 2);
      g.fill();
    }
    const slw = Math.max(1, s * 0.02);
    for (const k of [1, 2]) {
      const gy = py + plankH * k;
      g.strokeStyle = P.seamDark;
      g.lineWidth = slw;
      g.beginPath();
      g.moveTo(px, gy);
      g.lineTo(px + pw, gy);
      g.stroke();
      g.strokeStyle = P.seamLight;
      g.lineWidth = Math.max(0.8, s * 0.012);
      g.beginPath();
      g.moveTo(px, gy + slw * 0.95);
      g.lineTo(px + pw, gy + slw * 0.95);
      g.stroke();
    }
    const d = Math.max(2, s * 0.085);
    let ig = g.createLinearGradient(0, py, 0, py + d);
    ig.addColorStop(0, "rgba(68,33,8,0.44)");
    ig.addColorStop(1, "rgba(68,33,8,0)");
    g.fillStyle = ig;
    g.fillRect(px, py, pw, d);
    ig = g.createLinearGradient(px, 0, px + d * 0.72, 0);
    ig.addColorStop(0, "rgba(68,33,8,0.34)");
    ig.addColorStop(1, "rgba(68,33,8,0)");
    g.fillStyle = ig;
    g.fillRect(px, py, d * 0.72, ph);
    ig = g.createLinearGradient(0, py + ph - d * 0.55, 0, py + ph);
    ig.addColorStop(0, "rgba(255,242,214,0)");
    ig.addColorStop(1, "rgba(255,242,214,0.34)");
    g.fillStyle = ig;
    g.fillRect(px, py + ph - d * 0.55, pw, d * 0.55);
    ig = g.createLinearGradient(px + pw - d * 0.45, 0, px + pw, 0);
    ig.addColorStop(0, "rgba(255,242,214,0)");
    ig.addColorStop(1, "rgba(255,242,214,0.26)");
    g.fillStyle = ig;
    g.fillRect(px + pw - d * 0.45, py, d * 0.45, ph);
    rr(g, px, py, pw, ph, prad);
    g.strokeStyle = "rgba(78,38,10,0.46)";
    g.lineWidth = Math.max(1, s * 0.016);
    g.stroke();
    g.restore();
    g.beginPath();
    roundPath(g, xL, yT, w, topH, rad);
    roundPath(g, px, py, pw, ph, prad);
    const fg = g.createLinearGradient(xL, yT, xL + w * 0.62, yT + topH);
    fg.addColorStop(0, P.frameTop);
    fg.addColorStop(0.55, P.frame);
    fg.addColorStop(1, P.frameLow);
    g.fillStyle = fg;
    g.fill("evenodd");
    const flw = Math.max(0.8, s * 0.014);
    const fa = 0.24;
    grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
    grainH(g, xL + inset * 0.9, xL + w - inset * 0.9, yT + topH - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
    grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
    grainV(g, yT + inset * 0.9, yT + topH - inset * 0.9, xL + w - inset * 0.36, inset * 0.1, `rgba(${P.grain},${fa})`, flw);
    const mlw = Math.max(1, s * 0.018);
    g.lineCap = "round";
    g.strokeStyle = "rgba(92,46,12,0.42)";
    g.lineWidth = mlw;
    g.beginPath();
    g.moveTo(xL, yT);
    g.lineTo(px, py);
    g.moveTo(xL + w, yT);
    g.lineTo(px + pw, py);
    g.moveTo(xL, yT + topH);
    g.lineTo(px, py + ph);
    g.moveTo(xL + w, yT + topH);
    g.lineTo(px + pw, py + ph);
    g.stroke();
    g.strokeStyle = "rgba(255,242,214,0.30)";
    g.lineWidth = mlw * 0.7;
    g.beginPath();
    g.moveTo(xL + mlw * 1.1, yT + mlw * 0.6);
    g.lineTo(px - mlw * 0.4, py + mlw * 0.5);
    g.moveTo(xL + w - mlw * 1.1, yT + mlw * 0.6);
    g.lineTo(px + pw + mlw * 0.4, py + mlw * 0.5);
    g.moveTo(xL + mlw * 1.1, yT + topH - mlw * 0.6);
    g.lineTo(px - mlw * 0.4, py + ph - mlw * 0.5);
    g.moveTo(xL + w - mlw * 1.1, yT + topH - mlw * 0.6);
    g.lineTo(px + pw + mlw * 0.4, py + ph - mlw * 0.5);
    g.stroke();
    const rim = g.createLinearGradient(xL, yT, xL + w, yT + topH);
    rim.addColorStop(0, "rgba(255,250,238,0.66)");
    rim.addColorStop(0.42, "rgba(255,250,238,0.06)");
    rim.addColorStop(0.58, "rgba(66,32,8,0.05)");
    rim.addColorStop(1, "rgba(66,32,8,0.44)");
    rr(g, xL + lw * 0.55, yT + lw * 0.55, w - lw * 1.1, topH - lw * 1.1, rad - lw * 0.5);
    g.strokeStyle = rim;
    g.lineWidth = lw * 1.35;
    g.stroke();
    const lip = g.createLinearGradient(px, py, px + pw, py + ph);
    lip.addColorStop(0, "rgba(66,32,8,0.5)");
    lip.addColorStop(0.45, "rgba(66,32,8,0.06)");
    lip.addColorStop(0.55, "rgba(255,244,222,0.06)");
    lip.addColorStop(1, "rgba(255,244,222,0.48)");
    rr(g, px, py, pw, ph, prad);
    g.strokeStyle = lip;
    g.lineWidth = lw * 1.1;
    g.stroke();
    const sheen = g.createLinearGradient(xL, yT, xL + w * 0.72, yT + topH * 0.72);
    sheen.addColorStop(0, "rgba(255,255,255,0.24)");
    sheen.addColorStop(0.42, "rgba(255,255,255,0.05)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    g.fillRect(xL, yT, w, topH);
    const nr = Math.max(1.4, s * 0.03);
    const nails = [
      [xL + inset * 0.5, yT + inset * 0.5],
      [xL + w - inset * 0.5, yT + inset * 0.5],
      [xL + inset * 0.5, yT + topH - inset * 0.5],
      [xL + w - inset * 0.5, yT + topH - inset * 0.5]
    ];
    for (const [nx, ny] of nails) {
      g.fillStyle = "rgba(58,29,7,0.38)";
      g.beginPath();
      g.arc(nx + nr * 0.28, ny + nr * 0.34, nr * 1.08, 0, Math.PI * 2);
      g.fill();
      const ng = g.createRadialGradient(nx - nr * 0.36, ny - nr * 0.36, nr * 0.08, nx, ny, nr * 1.05);
      ng.addColorStop(0, P.nailHi);
      ng.addColorStop(0.5, P.nailMid);
      ng.addColorStop(1, P.nailLo);
      g.fillStyle = ng;
      g.beginPath();
      g.arc(nx, ny, nr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(66,35,10,0.55)";
      g.lineWidth = Math.max(0.6, s * 9e-3);
      g.stroke();
    }
    g.restore();
    rr(g, xL, yT, w, topH, rad);
    g.strokeStyle = P.edge;
    g.lineWidth = Math.max(1.2, s * 0.024);
    g.stroke();
  }

  // ../../../ai-projects/sokoban-mini-game/src/render/player.ts
  function puffs(ctx, cx, cy, s, list, fill, edge) {
    ctx.fillStyle = edge;
    for (const [dx, dy, r] of list) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s + s * 0.014, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    for (const [dx, dy, r] of list) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function curl(ctx, x, y, r) {
    ctx.strokeStyle = C.woolCurl;
    ctx.lineWidth = Math.max(1, r * 0.2);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.95);
    ctx.stroke();
  }
  function ear(ctx, x, y, s, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = C.woolEdge;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.078, s * 0.052, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.face;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.066, s * 0.041, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.blush;
    ctx.beginPath();
    ctx.ellipse(0, s * 6e-3, s * 0.036, s * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  var BODY = [
    [-0.17, 0.03, 0.115],
    [0.17, 0.03, 0.115],
    [-0.1, -0.06, 0.125],
    [0.1, -0.06, 0.125],
    [-0.12, 0.11, 0.115],
    [0.12, 0.11, 0.115],
    [0, 0.13, 0.12],
    [0, -0.09, 0.13]
  ];
  var FRINGE = [
    [-0.11, -0.1, 0.075],
    [0, -0.13, 0.082],
    [0.11, -0.1, 0.075]
  ];
  function drawPlayer(ctx, cx, cy, s, dir, walk, moving) {
    const swing = moving ? Math.sin(walk * Math.PI) : 0;
    const bob = Math.abs(swing) * s * 0.035;
    const y = cy - bob;
    ctx.fillStyle = "rgba(120,68,86,0.20)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.34, s * 0.27, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.hoof;
    const hoofW = s * 0.09;
    const hoofH = s * 0.08;
    rr(ctx, cx - s * 0.12, y + s * 0.21 + swing * s * 0.02, hoofW, hoofH, s * 0.03);
    ctx.fill();
    rr(ctx, cx + s * 0.04, y + s * 0.21 - swing * s * 0.02, hoofW, hoofH, s * 0.03);
    ctx.fill();
    ctx.fillStyle = "#836562";
    rr(ctx, cx - s * 0.18, y + s * 0.24 - swing * s * 0.03, hoofW, hoofH, s * 0.03);
    ctx.fill();
    rr(ctx, cx + s * 0.09, y + s * 0.24 + swing * s * 0.03, hoofW, hoofH, s * 0.03);
    ctx.fill();
    const by = y + s * 0.1;
    puffs(ctx, cx, by, s, BODY, C.wool, C.woolEdge);
    curl(ctx, cx - s * 0.12, by + s * 0.07, s * 0.035);
    curl(ctx, cx + s * 0.12, by + s * 0.06, s * 0.035);
    curl(ctx, cx, by + s * 0.13, s * 0.032);
    rr(ctx, cx - s * 0.16, y + s * 0.035, s * 0.32, s * 0.075, s * 0.035);
    ctx.fillStyle = C.scarf;
    ctx.fill();
    rr(ctx, cx + s * 0.09, y + s * 0.065 + swing * s * 0.022, s * 0.095, s * 0.145, s * 0.035);
    ctx.fillStyle = C.scarfDark;
    ctx.fill();
    const hy = y - s * 0.15;
    const r = s * 0.185;
    const hx = cx + (dir === 2 ? -r * 0.16 : dir === 3 ? r * 0.16 : 0);
    const back = dir === 0;
    ear(ctx, hx - r * 1.05, hy + r * 0.1, s, -0.5);
    ear(ctx, hx + r * 1.05, hy + r * 0.1, s, 0.5);
    if (back) {
      puffs(ctx, hx, hy, s, [
        [-0.11, -0.04, 0.11],
        [0.11, -0.04, 0.11],
        [-0.08, 0.08, 0.11],
        [0.08, 0.08, 0.11],
        [0, 0, 0.13]
      ], C.wool, C.woolEdge);
      curl(ctx, hx - s * 0.06, hy - s * 0.01, s * 0.038);
      curl(ctx, hx + s * 0.07, hy + s * 0.06, s * 0.038);
    } else {
      ctx.fillStyle = C.woolEdge;
      ctx.beginPath();
      ctx.arc(hx, hy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.wool;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      const fx = hx + (dir === 2 ? -r * 0.14 : dir === 3 ? r * 0.14 : 0);
      ctx.fillStyle = C.face;
      ctx.beginPath();
      ctx.ellipse(fx, hy + r * 0.14, r * 0.82, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      const eyes = dir === 1 ? [fx - r * 0.36, fx + r * 0.36] : [fx + (dir === 2 ? -r * 0.36 : r * 0.36)];
      for (const ex of eyes) {
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(ex, hy + r * 0.14, s * 0.032, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(ex - s * 9e-3, hy + r * 0.11, s * 0.01, 0, Math.PI * 2);
        ctx.fill();
      }
      const cheeks = dir === 1 ? [fx - r * 0.62, fx + r * 0.62] : [fx + (dir === 2 ? -r * 0.6 : r * 0.6)];
      ctx.fillStyle = C.blush;
      for (const bx of cheeks) {
        ctx.beginPath();
        ctx.ellipse(bx, hy + r * 0.36, s * 0.042, s * 0.028, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = C.inkSoft;
      ctx.lineWidth = Math.max(1, s * 0.022);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(fx + (dir === 1 ? 0 : dir === 2 ? -r * 0.18 : r * 0.18), hy + r * 0.32, r * 0.14, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      puffs(ctx, hx, hy, s, FRINGE, C.wool, C.woolEdge);
    }
  }

  // preview.ts
  var K = 2;
  var mk = () => document.createElement("canvas");
  function txt(g, str, x, y, size, color, weight = 400, align = "left") {
    g.font = `${weight >= 600 ? "bold" : "normal"} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(str, x, y);
  }
  function card(g, x, y, w, h) {
    g.save();
    g.shadowColor = "rgba(120,68,86,0.16)";
    g.shadowBlur = 24;
    g.shadowOffsetY = 10;
    rr(g, x, y, w, h, 26);
    g.fillStyle = "rgba(255,255,255,0.84)";
    g.fill();
    g.restore();
    rr(g, x, y, w, h, 26);
    g.strokeStyle = "rgba(240,215,225,0.95)";
    g.lineWidth = 1.5;
    g.stroke();
  }
  function tag(g, str, x, y, fill, color) {
    g.font = 'bold 13px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    const w = g.measureText(str).width + 22;
    rr(g, x, y, w, 26, 13);
    g.fillStyle = fill;
    g.fill();
    txt(g, str, x + w / 2, y + 13.5, 13, color, 700, "center");
  }
  function drawNow(g, cx, cy, s, dir) {
    drawPlayer(g, cx, cy, s, dir, 0, false);
  }
  function puffs2(ctx, cx, cy, s, list, fill, edge) {
    ctx.fillStyle = edge;
    for (const [dx, dy, r] of list) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s + s * 0.014, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    for (const [dx, dy, r] of list) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function curl2(ctx, x, y, r) {
    ctx.strokeStyle = C.woolCurl;
    ctx.lineWidth = Math.max(1, r * 0.2);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.95);
    ctx.stroke();
  }
  function ear2(ctx, x, y, s, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = C.woolEdge;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.09, s * 0.056, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.face;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.076, s * 0.044, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.blush;
    ctx.beginPath();
    ctx.ellipse(0, s * 6e-3, s * 0.042, s * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function tuft(ctx, x, y, s) {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - s * 0.02, y - s * 0.11, x + s * 0.095, y - s * 0.135, x + s * 0.088, y - s * 0.052);
      ctx.bezierCurveTo(x + s * 0.085, y - s * 0.02, x + s * 0.045, y - s * 0.012, x + s * 0.04, y - s * 0.04);
    };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = C.woolEdge;
    ctx.lineWidth = s * 0.052;
    path();
    ctx.stroke();
    ctx.strokeStyle = C.wool;
    ctx.lineWidth = s * 0.03;
    path();
    ctx.stroke();
  }
  var BODY2 = [
    [0, 0, 0.185],
    [-0.15, 0.02, 0.115],
    [0.15, 0.02, 0.115],
    [-0.09, 0.1, 0.115],
    [0.09, 0.1, 0.115],
    [0, -0.08, 0.14]
  ];
  var HEAD_FLUFF = [
    [-0.125, -0.155, 0.085],
    [0, -0.19, 0.095],
    [0.125, -0.155, 0.085]
  ];
  var FRINGE2 = [
    [-0.115, -0.105, 0.072],
    [0, -0.135, 0.082],
    [0.115, -0.105, 0.072]
  ];
  function drawDerp(ctx, cx, cy, s, dir, walk = 0, moving = false) {
    const swing = moving ? Math.sin(walk * Math.PI) : 0;
    const bob = Math.abs(swing) * s * 0.03;
    const y = cy - bob;
    ctx.fillStyle = "rgba(120,68,86,0.20)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.355, s * 0.265, s * 0.078, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.hoof;
    const fw = s * 0.085;
    const fh = s * 0.07;
    rr(ctx, cx - s * 0.125, y + s * 0.305 + swing * s * 0.025, fw, fh, s * 0.03);
    ctx.fill();
    rr(ctx, cx + s * 0.04, y + s * 0.305 - swing * s * 0.025, fw, fh, s * 0.03);
    ctx.fill();
    const by = y + s * 0.13;
    puffs2(ctx, cx, by, s, BODY2, C.wool, C.woolEdge);
    curl2(ctx, cx - s * 0.115, by + s * 0.085, s * 0.034);
    curl2(ctx, cx + s * 0.115, by + s * 0.075, s * 0.034);
    curl2(ctx, cx, by + s * 0.145, s * 0.031);
    rr(ctx, cx - s * 0.155, y + s * 0.055, s * 0.31, s * 0.072, s * 0.034);
    ctx.fillStyle = C.scarf;
    ctx.fill();
    rr(ctx, cx + s * 0.085, y + s * 0.085 + swing * s * 0.022, s * 0.09, s * 0.14, s * 0.034);
    ctx.fillStyle = C.scarfDark;
    ctx.fill();
    const r = s * 0.22;
    const hy = y - s * 0.15;
    const hx = cx + (dir === 2 ? -r * 0.16 : dir === 3 ? r * 0.16 : 0);
    const back = dir === 0;
    ear2(ctx, hx - r * 1, hy + r * 0.3, s, -0.85);
    ear2(ctx, hx + r * 1, hy + r * 0.3, s, 0.85);
    puffs2(ctx, hx, hy, s, HEAD_FLUFF, C.wool, C.woolEdge);
    ctx.fillStyle = C.woolEdge;
    ctx.beginPath();
    ctx.arc(hx, hy, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.wool;
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.fill();
    if (back) {
      puffs2(ctx, hx, hy, s, [
        [-0.115, 0.02, 0.105],
        [0.115, 0.02, 0.105],
        [-0.07, 0.12, 0.105],
        [0.07, 0.12, 0.105],
        [0, 0.04, 0.135]
      ], C.wool, C.woolEdge);
      curl2(ctx, hx - s * 0.065, hy + s * 0.02, s * 0.04);
      curl2(ctx, hx + s * 0.07, hy + s * 0.09, s * 0.04);
      curl2(ctx, hx - s * 0.02, hy + s * 0.12, s * 0.034);
    } else {
      const fx = hx + (dir === 2 ? -r * 0.15 : dir === 3 ? r * 0.15 : 0);
      ctx.fillStyle = C.face;
      ctx.beginPath();
      ctx.ellipse(fx, hy + r * 0.17, r * 0.88, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      const er = s * 0.058;
      const eyes = dir === 1 ? [fx - r * 0.45, fx + r * 0.45] : [fx + (dir === 2 ? -r * 0.32 : r * 0.32)];
      for (const ex of eyes) {
        const ey = hy + r * 0.13;
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(ex - er * 0.3, ey - er * 0.32, er * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + er * 0.34, ey + er * 0.36, er * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const cheeks = dir === 1 ? [fx - r * 0.64, fx + r * 0.64] : [fx + (dir === 2 ? -r * 0.58 : r * 0.58)];
      ctx.fillStyle = C.blush;
      for (const bx of cheeks) {
        ctx.beginPath();
        ctx.ellipse(bx, hy + r * 0.44, s * 0.058, s * 0.036, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = C.inkSoft;
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.lineCap = "round";
      const my = hy + r * 0.52;
      if (dir === 1) {
        const mr = r * 0.17;
        ctx.beginPath();
        ctx.arc(fx - mr, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(fx + mr, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      } else {
        const mx = fx + (dir === 2 ? -r * 0.2 : r * 0.2);
        const mr = r * 0.13;
        ctx.beginPath();
        ctx.arc(mx - mr * 0.6, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx + mr * 0.6, my, mr, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      }
      puffs2(ctx, hx, hy, s, FRINGE2, C.wool, C.woolEdge);
    }
    tuft(ctx, hx + s * 0.01, hy - r * 1, s);
  }
  function drawTarget(g, cx, cy, s) {
    const r = s * 0.24;
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.PI / 4);
    g.shadowColor = "rgba(39,164,126,0.55)";
    g.shadowBlur = s * 0.28;
    rr(g, -r, -r, r * 2, r * 2, r * 0.32);
    g.fillStyle = "rgba(39,164,126,0.20)";
    g.fill();
    g.shadowColor = "transparent";
    g.shadowBlur = 0;
    g.strokeStyle = C.accent;
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s * 0.045, 0, Math.PI * 2);
    g.fillStyle = C.accent;
    g.fill();
    g.restore();
  }
  function drawMock(g, ox, oy, cell) {
    const spr = new Sprites(cell, K, mk);
    const pad = Math.ceil(cell * 0.3);
    const lift = Math.round(cell * 0.1);
    const L = ["#######", "#     #", "# $ . #", "#  @$ #", "# *   #", "#######"];
    const rows = L.length;
    const cols = L[0].length;
    const m = cell * 0.2;
    g.save();
    g.shadowColor = C.shadow;
    g.shadowBlur = 20;
    g.shadowOffsetY = 9;
    rr(g, ox - m, oy - m, cols * cell + m * 2, rows * cell + m * 2, cell * 0.3);
    g.fillStyle = C.plinth;
    g.fill();
    g.restore();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (L[y][x] === "#") continue;
        g.drawImage((x + y) % 2 === 0 ? spr.floorA : spr.floorB, ox + x * cell, oy + y * cell, cell, cell);
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (L[y][x] === ".") drawTarget(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell);
      }
    }
    const items = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const ch = L[y][x];
        if (ch === "#") {
          items.push({ y, draw: () => g.drawImage(spr.wall, ox + x * cell, oy + y * cell, cell, cell) });
        } else if (ch === "$" || ch === "*") {
          const img = ch === "*" ? spr.crateOk : spr.crate;
          items.push({
            y,
            draw: () => g.drawImage(img, ox + x * cell - pad / 2, oy + y * cell - pad / 2 - lift, cell + pad, cell + pad)
          });
        } else if (ch === "@") {
          items.push({ y, draw: () => drawDerp(g, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 1.15, 1) });
        }
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
  }
  function main() {
    const W = 1200;
    const H = 900;
    const cv = document.getElementById("sheet");
    cv.width = W * K;
    cv.height = H * K;
    const g = cv.getContext("2d");
    g.scale(K, K);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, C.bgTop);
    bg.addColorStop(1, C.bgBottom);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const blobs = [
      [W * 0.06, H * 0.14, W * 0.4, C.blobA],
      [W * 0.96, H * 0.4, W * 0.38, C.blobB],
      [W * 0.2, H * 0.94, W * 0.42, C.blobC]
    ];
    for (const [x, y, r, color] of blobs) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g.globalAlpha = 0.55;
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    txt(g, "\u5C0F\u7F8A\u5446\u840C\u7248 \xB7 \u6548\u679C\u9884\u89C8", 40, 44, 27, C.ink, 700);
    txt(g, "\u5934\u66F4\u5927\u66F4\u5706\u3001\u9ED1\u8C46\u5927\u773C\u914D \u03C9 \u5C0F\u5634\u3001\u5934\u9876\u4E00\u64AE\u5446\u6BDB\u3001\u8033\u6735\u8037\u62C9\u4E0B\u6765\uFF0C\u8EAB\u4F53\u7F29\u6210\u7CEF\u7C73\u56E2\uFF1B\u56F4\u5DFE\u3001\u816E\u7EA2\u3001\u914D\u8272\u548C\u56DB\u65B9\u5411\u884C\u8D70\u90FD\u4FDD\u7559", 40, 80, 13.5, C.inkSoft);
    const cardY = 108;
    const cardH = 420;
    const cardW = 357;
    const xs = [40, 421, 802];
    card(g, xs[0], cardY, cardW, cardH);
    tag(g, "\u73B0\u5728", xs[0] + 18, cardY + 16, "#F3E6EC", C.inkSoft);
    drawNow(g, xs[0] + cardW / 2, cardY + 226, 215, 1);
    txt(g, "\u5706\u8138 + \u5C0F\u773C\u775B + \u5C0F\u5FAE\u7B11", xs[0] + cardW / 2, cardY + 352, 15, C.ink, 700, "center");
    txt(g, "\u6BDB\u7ED2\u8EAB\u4F53\u504F\u5927\uFF0C\u8868\u60C5\u504F\u201C\u4E56\u201D", xs[0] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, "center");
    card(g, xs[1], cardY, cardW, cardH);
    tag(g, "\u5446\u840C\u7248", xs[1] + 18, cardY + 16, C.accentSoft, C.accentDark);
    drawDerp(g, xs[1] + cardW / 2, cardY + 226, 215, 1);
    txt(g, "\u5927\u5934 + \u9ED1\u8C46\u5927\u773C + \u03C9 \u5C0F\u5634 + \u5446\u6BDB", xs[1] + cardW / 2, cardY + 352, 15, C.ink, 700, "center");
    txt(g, "\u8EAB\u4F53\u7F29\u6210\u7CEF\u7C73\u56E2\uFF0C\u8033\u6735\u8037\u62C9\uFF0C\u816E\u7EA2\u66F4\u5927", xs[1] + cardW / 2, cardY + 378, 12.5, C.inkSoft, 400, "center");
    card(g, xs[2], cardY, cardW, cardH);
    tag(g, "\u5446\u840C\u7248 \xB7 \u56DB\u65B9\u5411", xs[2] + 18, cardY + 16, C.accentSoft, C.accentDark);
    const dirs = [
      { d: 0, label: "\u4E0A\uFF08\u80CC\u5F71\uFF09" },
      { d: 1, label: "\u4E0B\uFF08\u6B63\u9762\uFF09" },
      { d: 2, label: "\u5DE6" },
      { d: 3, label: "\u53F3" }
    ];
    const gx = xs[2] + cardW / 2;
    dirs.forEach((it, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = gx + (col === 0 ? -78 : 78);
      const cy = cardY + 132 + row * 128;
      drawDerp(g, cx, cy, 86, it.d);
      txt(g, it.label, cx, cy + 52, 12, C.inkSoft, 400, "center");
    });
    txt(g, "\u8D70\u8DEF\u65F6\u5C0F\u77ED\u817F\u4EA4\u66FF\u3001\u8EAB\u4F53\u8F7B\u8F7B\u4E00\u98A0", gx, cardY + 356, 12.5, C.ink, 700, "center");
    txt(g, "\u56F4\u5DFE\u5C0F\u5C3E\u5DF4\u8DDF\u7740\u6446\u52A8", gx, cardY + 378, 12.5, C.inkSoft, 400, "center");
    txt(g, "\u653E\u8FDB\u5173\u5361\u91CC\u7684\u6837\u5B50\uFF08\u6E38\u620F\u5185\u5B9E\u9645\u5927\u5C0F\uFF09", 40, 566, 17, C.ink, 700);
    drawMock(g, 439, 590, 46);
    const bullets = [
      ["\u5934\u8EAB\u6BD4", "\u5934\u534A\u5F84\u52A0\u5927\u4E00\u5708\uFF0C\u8EAB\u4F53\u7F29\u6210\u7CEF\u7C73\u56E2\uFF0C\u66F4\u201C\u5E7C\u201D"],
      ["\u773C\u775B", "\u9ED1\u8C46\u5927\u773C + \u4E00\u5927\u4E00\u5C0F\u4E24\u5904\u9AD8\u5149\uFF0C\u773C\u8DDD\u62C9\u5BBD\u663E\u5446"],
      ["\u5634\u5DF4", "\u5C0F\u5C0F\u7684 \u03C9 \u5634\uFF0C\u53D6\u4EE3\u539F\u6765\u7684\u5355\u5F27\u5FAE\u7B11"],
      ["\u5446\u6BDB\u548C\u8033\u6735", "\u5934\u9876\u4E00\u64AE\u5377\u6BDB\uFF0C\u8033\u6735\u5411\u5916\u8037\u62C9\uFF0C\u816E\u7EA2\u52A0\u5927"]
    ];
    bullets.forEach(([k, v], i) => {
      const y = 606 + i * 46;
      g.fillStyle = C.accent;
      g.beginPath();
      g.arc(46, y, 3.5, 0, Math.PI * 2);
      g.fill();
      txt(g, k, 60, y, 14.5, C.ink, 700);
      txt(g, v, 60, y + 20, 12.5, C.inkSoft);
    });
    const nx = 826;
    const ny = 594;
    const nw = 334;
    const nh = 262;
    card(g, nx, ny, nw, nh);
    txt(g, "\u6539\u52A8\u8BF4\u660E", nx + 22, ny + 32, 15, C.ink, 700);
    const notes = [
      "\xB7 \u53EA\u6539 src/render/player.ts \u91CC\u7684 drawPlayer()",
      "\xB7 \u4ECD\u6309\u683C\u5B50\u5C3A\u5BF8\u7F29\u653E\uFF0C\u56DB\u65B9\u5411\u3001\u8D70\u8DEF\u6446\u52A8\u90FD\u4FDD\u7559",
      "\xB7 \u7EAF Canvas 2D \u7ED8\u5236\uFF0C\u4E0D\u65B0\u589E\u56FE\u7247\u8D44\u6E90",
      "\xB7 \u914D\u8272\u6CBF\u7528 pal.ts\uFF1A\u767D\u6BDB\u3001\u7C73\u767D\u8138\u3001\u73CA\u745A\u7EA2\u56F4\u5DFE",
      "\xB7 \u786E\u8BA4\u540E\u66FF\u6362\u5E76\u91CD\u6253 game.js\uFF0C\u518D\u622A\u771F\u5B9E\u5173\u5361\u590D\u6838"
    ];
    notes.forEach((s, i) => txt(g, s, nx + 22, ny + 68 + i * 34, 13, C.inkSoft));
    txt(g, "\u786E\u8BA4\u65B9\u5411\u540E\u5C31\u628A drawPlayer() \u6362\u8FDB\u9879\u76EE\uFF0C\u91CD\u65B0\u6784\u5EFA\u5E76\u622A\u771F\u5B9E\u5173\u5361\u56FE\u590D\u6838", 40, 878, 12, C.inkFaint);
  }
  main();
})();
