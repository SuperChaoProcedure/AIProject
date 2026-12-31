import type { SavedLook } from '../types';

const STORAGE_KEY = 'mirra.lookbook.v1';
const MAX_LOOKS = 12;

function isLook(value: unknown): value is SavedLook {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.garmentId === 'string' && typeof v.thumb === 'string';
}

export function loadLookbook(): SavedLook[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLook);
  } catch {
    return [];
  }
}

function persist(items: SavedLook[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export interface SaveLookResult {
  ok: boolean;
  items: SavedLook[];
  error?: string;
}

export function addLook(look: Omit<SavedLook, 'id' | 'createdAt'>): SaveLookResult {
  const existing = loadLookbook();
  const entry: SavedLook = {
    ...look,
    id: `look_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  const items = [entry, ...existing].slice(0, MAX_LOOKS);
  if (!persist(items)) {
    return {
      ok: false,
      items: existing,
      error: '浏览器本地存储不可用或空间不足，保存失败。可以改用「下载」导出图片。',
    };
  }
  return { ok: true, items };
}

export function deleteLook(id: string): SavedLook[] {
  const items = loadLookbook().filter((item) => item.id !== id);
  persist(items);
  return items;
}

export { MAX_LOOKS };
