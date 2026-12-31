import { useEffect } from 'react';
import type { SavedLook } from '../types';
import { IconBookmark, IconClose, IconDownload, IconTrash } from './icons';

interface LookbookDrawerProps {
  open: boolean;
  items: SavedLook[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onDownload: (look: SavedLook) => void;
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function LookbookDrawer({ open, items, onClose, onRemove, onDownload }: LookbookDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer-root" role="dialog" aria-modal="true" aria-label="灵感册">
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer">
        <div className="drawer-head">
          <div>
            <h2>灵感册</h2>
            <p>保存过的试穿造型，最多 12 套，存在本机浏览器里。</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭灵感册">
            <IconClose />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <span className="info-empty-icon">
              <IconBookmark />
            </span>
            <p>还没有保存的造型。穿好一件衣服后点顶部的「保存」，就会出现在这里。</p>
          </div>
        ) : (
          <ul className="look-list">
            {items.map((look) => (
              <li key={look.id} className="look-item">
                <img className="look-thumb" src={look.thumb} alt={look.garmentName} draggable={false} />
                <div className="look-meta">
                  <strong>{look.garmentName}</strong>
                  <span>
                    {look.modelLabel} · {formatTime(look.createdAt)}
                  </span>
                  <div className="look-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDownload(look)}>
                      <IconDownload width={14} height={14} />
                      <span>下载</span>
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRemove(look.id)}>
                      <IconTrash width={14} height={14} />
                      <span>删除</span>
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
