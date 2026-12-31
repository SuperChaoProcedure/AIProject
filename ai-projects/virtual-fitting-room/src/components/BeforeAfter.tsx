import { useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { clamp } from '../lib/geometry';
import { IconCompare } from './icons';

interface BeforeAfterProps {
  before: ReactNode;
  after: ReactNode;
  aspect: number;
  beforeLabel?: string;
  afterLabel?: string;
}

/** 试穿前后对比：左右两套图层叠放，右侧图层用 clip-path 按滑块位置裁切。 */
export function BeforeAfter({ before, after, aspect, beforeLabel = '试穿前', afterLabel = '试穿后' }: BeforeAfterProps) {
  const [pos, setPos] = useState(50);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    setPos(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
  };

  const handleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* 某些环境不支持 pointer capture，忽略 */
    }
    updateFromClientX(event.clientX);
  };

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(event.clientX);
  };

  const handleEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* 忽略 */
    }
  };

  const handleKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      setPos((p) => clamp(p - 4, 0, 100));
      event.preventDefault();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      setPos((p) => clamp(p + 4, 0, 100));
      event.preventDefault();
    } else if (event.key === 'Home') {
      setPos(0);
      event.preventDefault();
    } else if (event.key === 'End') {
      setPos(100);
      event.preventDefault();
    }
  };

  return (
    <div className="ba" style={{ ['--aspect' as string]: String(aspect) }}>
      <div
        ref={trackRef}
        className="ba-track"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleEnd}
        onPointerCancel={handleEnd}
      >
        <div className="ba-layer ba-before">{before}</div>
        <div className="ba-layer ba-after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
          {after}
        </div>
        <div className="ba-divider" style={{ left: `${pos}%` }}>
          <button
            type="button"
            className="ba-handle"
            role="slider"
            aria-label="拖动滑块对比试穿前后"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pos)}
            onKeyDown={handleKey}
          >
            <IconCompare width={16} height={16} />
          </button>
        </div>
        <span className="ba-tag ba-tag-before">{beforeLabel}</span>
        <span className="ba-tag ba-tag-after">{afterLabel}</span>
      </div>
    </div>
  );
}
