// 关卡数据的解析与校验。地图字符：# 墙，空格 地板，. 目标点，$ 箱子，* 归位的箱子，@ 玩家，+ 站在目标点上的玩家

export interface RawLevel {
  name: string;
  map: string[];
}

export interface Level {
  index: number;
  name: string;
  w: number;
  h: number;
  walls: Uint8Array;
  floors: Uint8Array;
  targets: Uint8Array;
  crates: number[];
  player: number;
  // 墙与地板合起来的外接矩形，用来给棋盘定位
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type Dir = 0 | 1 | 2 | 3; // 上、下、左、右
export const DX = [0, 0, -1, 1];
export const DY = [-1, 1, 0, 0];
export const OPPOSITE: Dir[] = [1, 0, 3, 2];

export function parseLevel(raw: RawLevel, index: number): Level {
  const h = raw.map.length;
  const w = Math.max(...raw.map.map((r) => r.length));
  const n = w * h;
  const walls = new Uint8Array(n);
  const floors = new Uint8Array(n);
  const targets = new Uint8Array(n);
  const crates: number[] = [];
  let player = -1;

  raw.map.forEach((line, y) => {
    for (let x = 0; x < w; x++) {
      const c = line[x] ?? ' ';
      const i = y * w + x;
      if (c === '#') walls[i] = 1;
      if (c === '.' || c === '*' || c === '+') targets[i] = 1;
      if (c === '$' || c === '*') crates.push(i);
      if (c === '@' || c === '+') player = i;
      if (!'# .$*@+'.includes(c)) throw new Error(`关卡「${raw.name}」有无法识别的字符 ${c}`);
    }
  });
  if (player < 0) throw new Error(`关卡「${raw.name}」没有玩家起点`);

  // 从玩家所在位置泛洪，淹到的才是关卡内部；墙外的空白不画
  const stack = [player];
  while (stack.length) {
    const i = stack.pop() as number;
    if (floors[i] || walls[i]) continue;
    floors[i] = 1;
    const x = i % w;
    const y = (i - x) / w;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      stack.push(ny * w + nx);
    }
  }

  if (crates.some((c) => !floors[c])) throw new Error(`关卡「${raw.name}」有箱子放在了走不到的地方`);
  let targetCount = 0;
  for (let i = 0; i < n; i++) {
    if (!targets[i]) continue;
    targetCount++;
    if (!floors[i]) throw new Error(`关卡「${raw.name}」有目标点放在了走不到的地方`);
  }
  if (targetCount !== crates.length) throw new Error(`关卡「${raw.name}」箱子 ${crates.length} 个，目标点 ${targetCount} 个`);

  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < n; i++) {
    if (!walls[i] && !floors[i]) continue;
    const x = i % w;
    const y = (i - x) / w;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return { index, name: raw.name, w, h, walls, floors, targets, crates, player, minX, minY, maxX, maxY };
}
