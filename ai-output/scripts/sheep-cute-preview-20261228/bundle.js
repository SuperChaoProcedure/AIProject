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
    // 小羊：奶油白卷毛 + 奶油脸蛋、棕琥珀眼珠、小粉鼻、柔和腮红、珊瑚红围巾 + 金铃铛
    lamb: {
      wool: "#FFFDF9",
      woolEdge: "#EADCE3",
      woolCurl: "#E8D7DE",
      woolShade: "rgba(212,182,188,0.34)",
      faceTop: "#FFF8EE",
      faceBottom: "#F9E7D6",
      earOuterTop: "#FDF4EA",
      earOuterBottom: "#F5E3D4",
      earInner: "#F9B0BA",
      earInnerMid: "#FBC3CA",
      earInnerLow: "#FCD7DB",
      eyeDark: "#4A2A1A",
      eyeGlow: "#B27C46",
      eyeMid: "#87522D",
      eyeRim: "#4E2D1A",
      eyeCore: "#24130B",
      eyeWarm: "rgba(255,214,170,0.30)",
      brow: "#D2A67F",
      noseTop: "#FBB9C1",
      noseBottom: "#F0929F",
      noseLine: "#DB7E8B",
      mouth: "#B96F61",
      blush0: "rgba(246,136,158,0.50)",
      blush1: "rgba(246,136,158,0.26)",
      blush2: "rgba(246,136,158,0)",
      scarf: "#E2644A",
      scarfDark: "#BF4D36",
      hoof: "#6E5352",
      bellHi: "#FFE9A8",
      bellMid: "#F6C14A",
      bellLo: "#D9951C",
      bellLine: "#B87A12",
      bellShade: "#9A6410",
      shadow: "rgba(120,68,86,0.20)"
    },
    gold: "#F2B53A",
    goldDark: "#D9951C"
  };

  // ../../../ai-projects/sokoban-mini-game/src/render/player.ts
  var P = C.lamb;
  function woolCloud(ctx, cx, cy, u, list, curls) {
    const edge = u * 0.065;
    let minX = 1e9;
    let minY = 1e9;
    let maxX = -1e9;
    let maxY = -1e9;
    ctx.fillStyle = P.woolEdge;
    for (const [dx, dy, rad] of list) {
      const x = cx + dx * u;
      const y = cy + dy * u;
      const R = rad * u;
      ctx.beginPath();
      ctx.arc(x, y, R + edge, 0, Math.PI * 2);
      ctx.fill();
      minX = Math.min(minX, x - R);
      maxX = Math.max(maxX, x + R);
      minY = Math.min(minY, y - R);
      maxY = Math.max(maxY, y + R);
    }
    ctx.save();
    ctx.beginPath();
    for (const [dx, dy, rad] of list) {
      const x = cx + dx * u;
      const y = cy + dy * u;
      const R = rad * u;
      ctx.moveTo(x + R, y);
      ctx.arc(x, y, R, 0, Math.PI * 2);
    }
    ctx.clip();
    ctx.fillStyle = P.wool;
    ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
    const sh = ctx.createLinearGradient(minX, minY, maxX * 0.45 + cx * 0.55, maxY);
    sh.addColorStop(0, "rgba(255,255,255,0)");
    sh.addColorStop(0.55, "rgba(240,224,226,0)");
    sh.addColorStop(1, P.woolShade);
    ctx.fillStyle = sh;
    ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
    ctx.restore();
    ctx.strokeStyle = P.woolCurl;
    ctx.lineWidth = Math.max(1, u * 0.08);
    ctx.lineCap = "round";
    for (const [dx, dy, rad] of curls) {
      const x = cx + dx * u;
      const y = cy + dy * u;
      const r0 = rad * u;
      ctx.beginPath();
      ctx.arc(x, y, r0, Math.PI * 0.95, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + r0 * 0.32, y + r0 * 0.22, r0 * 0.48, Math.PI * 1.05, Math.PI * 2.1);
      ctx.stroke();
    }
  }
  function ear(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = P.woolEdge;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.45, r * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    const og = ctx.createLinearGradient(0, -r * 0.25, 0, r * 0.25);
    og.addColorStop(0, P.earOuterTop);
    og.addColorStop(1, P.earOuterBottom);
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.43, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    const ig = ctx.createRadialGradient(0, r * 0.02, r * 0.02, 0, 0, r * 0.34);
    ig.addColorStop(0, P.earInner);
    ig.addColorStop(0.75, P.earInnerMid);
    ig.addColorStop(1, P.earInnerLow);
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.02, r * 0.3, r * 0.165, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function eye(ctx, ex, ey, rx, ry) {
    ctx.fillStyle = P.eyeDark;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const ig = ctx.createRadialGradient(ex, ey + ry * 0.25, rx * 0.1, ex, ey, rx * 1.02);
    ig.addColorStop(0, P.eyeGlow);
    ig.addColorStop(0.55, P.eyeMid);
    ig.addColorStop(1, P.eyeRim);
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.eyeCore;
    ctx.beginPath();
    ctx.ellipse(ex, ey - ry * 0.02, rx * 0.5, ry * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.eyeWarm;
    ctx.beginPath();
    ctx.ellipse(ex, ey + ry * 0.6, rx * 0.4, ry * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(ex - rx * 0.3, ey - ry * 0.32, rx * 0.34, ry * 0.3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + rx * 0.28, ey + ry * 0.34, rx * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  function nose(ctx, nx, ny, r) {
    const nw = r * 0.24;
    const nh = r * 0.17;
    ctx.beginPath();
    ctx.moveTo(nx, ny + nh * 0.58);
    ctx.bezierCurveTo(nx - nw * 0.58, ny + nh * 0.22, nx - nw * 0.56, ny - nh * 0.52, nx - nw * 0.12, ny - nh * 0.5);
    ctx.quadraticCurveTo(nx, ny - nh * 0.56, nx + nw * 0.12, ny - nh * 0.5);
    ctx.bezierCurveTo(nx + nw * 0.56, ny - nh * 0.52, nx + nw * 0.58, ny + nh * 0.22, nx, ny + nh * 0.58);
    ctx.closePath();
    const ng = ctx.createLinearGradient(0, ny - nh * 0.5, 0, ny + nh * 0.58);
    ng.addColorStop(0, P.noseTop);
    ng.addColorStop(1, P.noseBottom);
    ctx.fillStyle = ng;
    ctx.fill();
    ctx.strokeStyle = P.noseLine;
    ctx.lineWidth = Math.max(1, r * 0.028);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(nx - nw * 0.16, ny - nh * 0.18, nw * 0.15, nh * 0.12, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  var BODY_PUFFS = [
    [0, 0, 1.05],
    [-0.78, 0.15, 0.62],
    [0.78, 0.15, 0.62],
    [-0.42, 0.64, 0.56],
    [0.42, 0.64, 0.56]
  ];
  var BODY_CURLS = [
    [-0.45, 0.3, 0.23],
    [0.42, 0.36, 0.21],
    [0, 0.64, 0.19]
  ];
  var CROWN_PUFFS = [
    [0, -0.52, 0.46],
    [-0.52, -0.42, 0.4],
    [0.52, -0.42, 0.4],
    [-0.86, -0.04, 0.36],
    [0.86, -0.04, 0.36],
    [-0.3, -0.16, 0.36],
    [0.3, -0.16, 0.36],
    [-0.44, -0.44, 0.25],
    [0, -0.5, 0.27],
    [0.44, -0.44, 0.25],
    [-0.92, 0.44, 0.3],
    [0.92, 0.44, 0.3],
    [-0.86, 0.76, 0.24],
    [0.86, 0.76, 0.24]
  ];
  var CROWN_CURLS = [
    [-0.44, -0.58, 0.15],
    [0.06, -0.78, 0.14],
    [0.5, -0.56, 0.15],
    [-0.74, -0.2, 0.13],
    [0.76, -0.22, 0.13],
    [-0.2, -0.34, 0.12],
    [0.26, -0.32, 0.12],
    [-0.88, 0.42, 0.12],
    [0.9, 0.44, 0.12]
  ];
  var SIDE_PUFFS = [
    [0.1, -0.78, 0.42],
    [-0.45, -0.62, 0.5],
    [0.6, -0.5, 0.32],
    [-0.92, -0.25, 0.48],
    [-1.05, 0.3, 0.42],
    [-0.75, 0.7, 0.4],
    [-0.55, 0.05, 0.46]
  ];
  var SIDE_CURLS = [
    [-0.38, -0.6, 0.15],
    [0.14, -0.72, 0.13],
    [-0.86, -0.28, 0.13],
    [-1.02, 0.22, 0.12],
    [-0.62, 0.22, 0.12],
    [-0.82, 0.66, 0.11]
  ];
  var BACK_PUFFS = [
    [0, 0, 0.98],
    [-0.62, -0.52, 0.5],
    [0.62, -0.52, 0.5],
    [-0.86, 0.12, 0.46],
    [0.86, 0.12, 0.46],
    [-0.52, 0.72, 0.46],
    [0.52, 0.72, 0.46],
    [0, 0.9, 0.46],
    [0, -0.84, 0.5]
  ];
  var BACK_CURLS = [
    [-0.4, -0.5, 0.16],
    [0.22, -0.62, 0.15],
    [-0.1, 0.1, 0.16],
    [0.5, -0.1, 0.14],
    [-0.56, 0.36, 0.14],
    [0.3, 0.5, 0.14],
    [0, 0.74, 0.12]
  ];
  function drawHead(ctx, hx, hy, r, s, facing, back) {
    if (back) {
      ear(ctx, hx - r * 1.12, hy + r * 0.42, r, -0.4);
      ear(ctx, hx + r * 1.12, hy + r * 0.42, r, 0.4);
      woolCloud(ctx, hx, hy, r, BACK_PUFFS, BACK_CURLS);
      return;
    }
    if (facing !== 0) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(facing, 1);
      const facePath2 = () => {
        ctx.beginPath();
        ctx.ellipse(r * 0.32, r * 0.22, r * 0.68, r * 0.74, 0, 0, Math.PI * 2);
      };
      const face2 = ctx.createLinearGradient(0, -r * 0.52, 0, r * 0.96);
      face2.addColorStop(0, P.faceTop);
      face2.addColorStop(1, P.faceBottom);
      facePath2();
      ctx.fillStyle = face2;
      ctx.fill();
      woolCloud(ctx, 0, 0, r, SIDE_PUFFS, SIDE_CURLS);
      ear(ctx, -0.9 * r, 0.68 * r, r * 0.86, -1.18);
      ctx.save();
      facePath2();
      ctx.clip();
      {
        const bx = r * 0.08;
        const byy = r * 0.52;
        const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.3);
        bg.addColorStop(0, P.blush0);
        bg.addColorStop(0.6, P.blush1);
        bg.addColorStop(1, P.blush2);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, byy, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      const erx2 = r * 0.185;
      const ery2 = r * 0.215;
      const ex = r * 0.5;
      const ey2 = r * 0.2;
      eye(ctx, ex, ey2, erx2, ery2);
      ctx.strokeStyle = P.brow;
      ctx.lineWidth = Math.max(1, s * 0.018);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - r * 0.11, ey2 - ery2 * 1.5);
      ctx.quadraticCurveTo(ex, ey2 - ery2 * 1.66, ex + r * 0.11, ey2 - ery2 * 1.5);
      ctx.stroke();
      const nx2 = r * 0.97;
      const ny2 = r * 0.42;
      nose(ctx, nx2, ny2, r);
      ctx.strokeStyle = P.mouth;
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.lineCap = "round";
      const my2 = ny2 + r * 0.17;
      ctx.beginPath();
      ctx.moveTo(nx2, ny2 + r * 0.095);
      ctx.lineTo(nx2, my2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(nx2, my2);
      ctx.quadraticCurveTo(nx2 - r * 0.05, my2 + r * 0.14, nx2 - r * 0.22, my2 - r * 5e-3);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ear(ctx, hx - r * 1.12, hy + r * 0.42, r, -0.4);
    ear(ctx, hx + r * 1.12, hy + r * 0.42, r, 0.4);
    const fx = hx;
    const facePath = () => {
      ctx.beginPath();
      ctx.ellipse(fx, hy + r * 0.18, r * 0.86, r * 0.8, 0, 0, Math.PI * 2);
    };
    const face = ctx.createLinearGradient(0, hy - r * 0.55, 0, hy + r * 1);
    face.addColorStop(0, P.faceTop);
    face.addColorStop(1, P.faceBottom);
    facePath();
    ctx.fillStyle = face;
    ctx.fill();
    woolCloud(ctx, fx, hy, r, CROWN_PUFFS, CROWN_CURLS);
    const blush = (bx, byy) => {
      const bg = ctx.createRadialGradient(bx, byy, 0, bx, byy, r * 0.32);
      bg.addColorStop(0, P.blush0);
      bg.addColorStop(0.6, P.blush1);
      bg.addColorStop(1, P.blush2);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, byy, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.save();
    facePath();
    ctx.clip();
    blush(fx - r * 0.56, hy + r * 0.56);
    blush(fx + r * 0.56, hy + r * 0.56);
    ctx.restore();
    const erx = r * 0.185;
    const ery = r * 0.215;
    const ey = hy + r * 0.3;
    const brow = (bx) => {
      ctx.strokeStyle = P.brow;
      ctx.lineWidth = Math.max(1, s * 0.018);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.11, ey - ery * 1.5);
      ctx.quadraticCurveTo(bx, ey - ery * 1.66, bx + r * 0.11, ey - ery * 1.5);
      ctx.stroke();
    };
    eye(ctx, fx - r * 0.36, ey, erx, ery);
    eye(ctx, fx + r * 0.36, ey, erx, ery);
    brow(fx - r * 0.36);
    brow(fx + r * 0.36);
    const nx = fx;
    const ny = hy + r * 0.52;
    nose(ctx, nx, ny, r);
    ctx.strokeStyle = P.mouth;
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.lineCap = "round";
    const my = ny + r * 0.17;
    const mw = r * 0.19;
    ctx.beginPath();
    ctx.moveTo(nx, ny + r * 0.095);
    ctx.lineTo(nx, my);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nx, my);
    ctx.quadraticCurveTo(nx - mw * 0.45, my + r * 0.13, nx - mw, my + r * 0.015);
    ctx.moveTo(nx, my);
    ctx.quadraticCurveTo(nx + mw * 0.45, my + r * 0.13, nx + mw, my + r * 0.015);
    ctx.stroke();
  }
  var SWAY_HZ = 0.37;
  var SWAY_TILT = 0.13;
  var HEAD_LAG = 0.075;
  function drawPlayer(ctx, cx, cy, s, dir, walk, moving, time = 0) {
    const swing = moving ? Math.sin(walk * Math.PI) : 0;
    const phase = time * Math.PI * 2 * SWAY_HZ;
    const sway = moving ? 0 : Math.sin(phase);
    const tilt = sway * SWAY_TILT;
    const bob = Math.abs(swing) * s * 0.028;
    const r = s * 0.25;
    const back = dir === 0;
    const facing = dir === 2 ? -1 : dir === 3 ? 1 : 0;
    ctx.fillStyle = P.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.36, s * (0.275 + Math.abs(sway) * 0.012), s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy + s * 0.33);
    ctx.rotate(tilt);
    ctx.translate(-cx, -(cy + s * 0.33));
    const y = cy - bob;
    const hy = y - s * 0.14;
    const hx = cx + facing * r * 0.1;
    ctx.fillStyle = P.hoof;
    const fw = s * 0.085;
    const fh = s * 0.07;
    rr(ctx, cx - s * 0.125, y + s * 0.3 + swing * s * 0.025, fw, fh, s * 0.03);
    ctx.fill();
    rr(ctx, cx + s * 0.04, y + s * 0.3 - swing * s * 0.025, fw, fh, s * 0.03);
    ctx.fill();
    const by = y + s * 0.155;
    woolCloud(ctx, cx - facing * s * 0.012, by, s * 0.15, BODY_PUFFS, BODY_CURLS);
    rr(ctx, cx - s * 0.155, y + s * 0.08, s * 0.31, s * 0.07, s * 0.035);
    ctx.fillStyle = P.scarf;
    ctx.fill();
    const tailSwing = moving ? swing : -Math.sin(phase - 0.7) * 0.85;
    const tailX = cx + (facing === 0 ? 1 : -facing) * s * 0.08;
    rr(ctx, tailX, y + s * 0.105 + tailSwing * s * 0.022, s * 0.085, s * 0.13, s * 0.03);
    ctx.fillStyle = P.scarfDark;
    ctx.fill();
    {
      const bx = cx + (facing === 0 ? -5e-3 : facing * 0.035) * s;
      const bcy = y + s * 0.152;
      const br = s * 0.042;
      const bg = ctx.createRadialGradient(bx - br * 0.3, bcy - br * 0.35, br * 0.1, bx, bcy, br * 1.05);
      bg.addColorStop(0, P.bellHi);
      bg.addColorStop(0.55, P.bellMid);
      bg.addColorStop(1, P.bellLo);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, bcy, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.bellLine;
      ctx.lineWidth = Math.max(1, s * 0.012);
      ctx.stroke();
      ctx.strokeStyle = P.bellShade;
      ctx.lineWidth = Math.max(1, s * 0.014);
      ctx.beginPath();
      ctx.moveTo(bx - br * 0.5, bcy + br * 0.28);
      ctx.lineTo(bx + br * 0.5, bcy + br * 0.28);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.arc(bx - br * 0.32, bcy - br * 0.34, br * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(hx, hy + r * 0.85);
    ctx.rotate(-sway * HEAD_LAG);
    ctx.translate(-hx, -(hy + r * 0.85));
    drawHead(ctx, hx, hy, r, s, facing, back);
    ctx.restore();
    ctx.restore();
  }

  // sway.ts
  var K = 2;
  var PERIOD = 1 / 0.37;
  function txt(g, str, x, y, size, color, weight = 400, align = "left") {
    g.font = `${weight >= 600 ? "bold" : "normal"} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(str, x, y);
  }
  function main() {
    const W = 1200;
    const H = 560;
    const cv = document.getElementById("sheet");
    cv.width = W * K;
    cv.height = H * K;
    cv.style.width = W + "px";
    cv.style.height = H + "px";
    const g = cv.getContext("2d");
    g.scale(K, K);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, C.bgTop);
    bg.addColorStop(1, C.bgBottom);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    txt(g, "\u5C0F\u7F8A \xB7 \u7AD9\u7ACB\u6447\u6446\u52A8\u6548\uFF08\u4E00\u4E2A\u5468\u671F 2.7 \u79D2\uFF09", 40, 46, 26, C.ink, 700);
    txt(g, "\u7AD9\u7ACB\u4E0D\u52A8\u65F6\u6574\u53EA\u7F8A\u7ED5\u811A\u5E95\u5DE6\u53F3\u8F7B\u6447 \xB17.4\xB0\uFF0C\u8111\u888B\u53CD\u5411\u6162\u534A\u62CD\uFF0C\u56F4\u5DFE\u5C3E\u5DF4\u8DDF\u7740\u8361\uFF1B\u8D70\u8DEF\u65F6\u5207\u6362\u4E3A\u5C0F\u8E44\u5B50\u4EA4\u66FF + \u4E0A\u4E0B\u8F7B\u98A0", 40, 84, 13.5, C.inkSoft);
    const frames = [
      { deg: 0, label: "0\xB0 \xB7 \u56DE\u6B63" },
      { deg: 90, label: "90\xB0 \xB7 \u6447\u5230\u6700\u53F3" },
      { deg: 180, label: "180\xB0 \xB7 \u56DE\u6B63" },
      { deg: 270, label: "270\xB0 \xB7 \u6447\u5230\u6700\u5DE6" }
    ];
    const s = 205;
    const baseY = 318;
    frames.forEach((f, i) => {
      const cx = 170 + i * 287;
      g.save();
      g.shadowColor = "rgba(120,68,86,0.14)";
      g.shadowBlur = 20;
      g.shadowOffsetY = 8;
      g.fillStyle = "rgba(255,255,255,0.82)";
      g.beginPath();
      g.roundRect(cx - 128, 116, 256, 360, 24);
      g.fill();
      g.restore();
      g.save();
      g.strokeStyle = "rgba(140,107,121,0.35)";
      g.lineWidth = 1.5;
      g.setLineDash([5, 6]);
      g.beginPath();
      g.moveTo(cx, 136);
      g.lineTo(cx, 430);
      g.stroke();
      g.restore();
      drawPlayer(g, cx, baseY, s, 1, 0, false, f.deg / 360 * PERIOD);
      txt(g, f.label, cx, 446, 13.5, C.ink, 700, "center");
    });
    txt(g, "\u865A\u7EBF\u662F\u7AD9\u7ACB\u4F4D\u7F6E\u7684\u4E2D\u8F74\uFF1A\u8EAB\u4F53\u6574\u4F53\u503E\u659C\uFF0C\u8111\u888B\u53CD\u5411\u8F7B\u6643\uFF0C\u5C3E\u5DF4\u6BD4\u8EAB\u4F53\u6162\u534A\u62CD", 40, 524, 12, C.inkFaint);
  }
  main();
})();
