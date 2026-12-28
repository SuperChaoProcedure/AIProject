// 通关进度存在玩家手机本地

export interface BestRecord {
  moves: number;
  pushes: number;
  stars: number;
}

export interface Progress {
  unlocked: number; // 已解锁到第几关（从 1 开始）
  best: Record<number, BestRecord>;
}

const KEY = 'sokoban-progress-v1';

export function loadProgress(get: (key: string) => string | null, total: number): Progress {
  const empty: Progress = { unlocked: 1, best: {} };
  try {
    const raw = get(KEY);
    if (!raw) return empty;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return empty;
    const unlocked = Number.isFinite(p.unlocked) ? Math.min(Math.max(1, Math.floor(p.unlocked)), total) : 1;
    const best: Record<number, BestRecord> = {};
    if (p.best && typeof p.best === 'object' && !Array.isArray(p.best)) {
      for (const k of Object.keys(p.best)) {
        const idx = Number(k);
        const b = p.best[k];
        if (!Number.isInteger(idx) || idx < 0 || idx >= total || !b || typeof b !== 'object') continue;
        if (!Number.isFinite(b.moves) || !Number.isFinite(b.pushes) || !Number.isFinite(b.stars)) continue;
        best[idx] = {
          moves: Math.max(0, Math.floor(b.moves)),
          pushes: Math.max(0, Math.floor(b.pushes)),
          stars: Math.min(3, Math.max(0, Math.floor(b.stars))),
        };
      }
    }
    return { unlocked, best };
  } catch {
    return empty;
  }
}

export function saveProgress(set: (key: string, value: string) => void, p: Progress): void {
  try {
    set(KEY, JSON.stringify(p));
  } catch {
    // 存不下也不影响这一局
  }
}

// 星级看推动次数：路线可以绕，但箱子每多推一下都离「最优」更远
export function starsFor(pushes: number, minPushes: number): number {
  if (pushes <= Math.ceil(minPushes * 1.1)) return 3;
  if (pushes <= minPushes * 2 + 1) return 2;
  return 1;
}
