// 推箱子的规则：走一步、推一步、撤销、重开，以及最基础的「箱子被顶进死角」判断

import { Dir, DX, DY, Level } from './level';

export interface MoveRecord {
  dir: Dir;
  pushed: boolean;
  playerFrom: number;
  playerTo: number;
  crateFrom: number; // 没推箱子时为 -1
  crateTo: number;
}

export class Board {
  readonly level: Level;
  crates: Set<number>;
  player: number;
  moves = 0;
  pushes = 0;
  readonly history: MoveRecord[] = [];

  constructor(level: Level) {
    this.level = level;
    this.crates = new Set(level.crates);
    this.player = level.player;
  }

  isWall(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.level.w || y >= this.level.h) return true;
    return this.level.walls[y * this.level.w + x] === 1;
  }

  tryMove(dir: Dir): MoveRecord | null {
    const w = this.level.w;
    const px = this.player % w;
    const py = (this.player - px) / w;
    const nx = px + DX[dir];
    const ny = py + DY[dir];
    if (this.isWall(nx, ny)) return null;

    const to = ny * w + nx;
    const rec: MoveRecord = { dir, pushed: false, playerFrom: this.player, playerTo: to, crateFrom: -1, crateTo: -1 };

    if (this.crates.has(to)) {
      const cx = nx + DX[dir];
      const cy = ny + DY[dir];
      if (this.isWall(cx, cy)) return null;
      const crateTo = cy * w + cx;
      if (this.crates.has(crateTo)) return null;
      this.crates.delete(to);
      this.crates.add(crateTo);
      rec.pushed = true;
      rec.crateFrom = to;
      rec.crateTo = crateTo;
      this.pushes++;
    }

    this.player = to;
    this.moves++;
    this.history.push(rec);
    return rec;
  }

  undo(): MoveRecord | null {
    const rec = this.history.pop();
    if (!rec) return null;
    if (rec.pushed) {
      this.crates.delete(rec.crateTo);
      this.crates.add(rec.crateFrom);
      this.pushes--;
    }
    this.player = rec.playerFrom;
    this.moves--;
    return rec;
  }

  restart(): void {
    this.crates = new Set(this.level.crates);
    this.player = this.level.player;
    this.moves = 0;
    this.pushes = 0;
    this.history.length = 0;
  }

  get solved(): boolean {
    for (const c of this.crates) if (!this.level.targets[c]) return false;
    return true;
  }

  // 两种一眼能看出的死局：箱子被两面垂直的墙夹住；或者箱子贴着一整排墙，沿这条线怎么推都碰不到目标点
  get deadlocked(): boolean {
    const w = this.level.w;
    const L = this.level;
    const targetOnRow = (y: number, x1: number, x2: number): boolean => {
      for (let x = x1; x <= x2; x++) if (L.targets[y * w + x]) return true;
      return false;
    };
    const targetOnCol = (x: number, y1: number, y2: number): boolean => {
      for (let y = y1; y <= y2; y++) if (L.targets[y * w + x]) return true;
      return false;
    };
    for (const c of this.crates) {
      if (L.targets[c]) continue;
      const x = c % w;
      const y = (c - x) / w;
      const up = this.isWall(x, y - 1);
      const down = this.isWall(x, y + 1);
      const left = this.isWall(x - 1, y);
      const right = this.isWall(x + 1, y);
      if ((up || down) && (left || right)) return true;

      // 四个箱子挤成 2x2 时互相卡死，谁也推不动；只要有一个没归位就再也解不开
      if (x + 1 < w && y + 1 < L.h &&
          this.crates.has(c + 1) && this.crates.has(c + w) && this.crates.has(c + w + 1) &&
          (!L.targets[c] || !L.targets[c + 1] || !L.targets[c + w] || !L.targets[c + w + 1])) return true;

      // 箱子贴着上方（或下方）一整排墙时，只能沿着这一行左右推。如果这一行能推到的范围里既没有目标点，
      // 也没有任何一格的上方是空地（能让它拐出去），就再也回不来了
      if (up || down) {
        let xa = x;
        let xb = x;
        while (xa - 1 >= 0 && !this.isWall(xa - 1, y)) xa--;
        while (xb + 1 < w && !this.isWall(xb + 1, y)) xb++;
        const blocked = (xx: number): boolean => (up ? this.isWall(xx, y - 1) : this.isWall(xx, y + 1));
        let canTurnOut = false;
        for (let xx = xa; xx <= xb; xx++) if (!blocked(xx)) canTurnOut = true;
        if (!canTurnOut && !targetOnRow(y, xa, xb)) return true;
      }
      if (left || right) {
        let ya = y;
        let yb = y;
        while (ya - 1 >= 0 && !this.isWall(x, ya - 1)) ya--;
        while (yb + 1 < L.h && !this.isWall(x, yb + 1)) yb++;
        const blocked = (yy: number): boolean => (left ? this.isWall(x - 1, yy) : this.isWall(x + 1, yy));
        let canTurnOut = false;
        for (let yy = ya; yy <= yb; yy++) if (!blocked(yy)) canTurnOut = true;
        if (!canTurnOut && !targetOnCol(x, ya, yb)) return true;
      }
    }
    return false;
  }
}
