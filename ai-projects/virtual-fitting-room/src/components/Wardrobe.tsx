import type { PointerEvent as ReactPointerEvent } from 'react';
import type { FittingPhase } from '../state/fittingMachine';
import type { Garment } from '../types';
import { IconCheck, IconGrip } from './icons';

interface WardrobeProps {
  garments: Garment[];
  wornGarmentId: string | null;
  dragGarmentId: string | null;
  phase: FittingPhase;
  onBeginDrag: (event: ReactPointerEvent<HTMLElement>, garment: Garment) => void;
  onQuickFit: (garment: Garment) => void;
  registerCard?: (id: string, el: HTMLElement | null) => void;
  onImageError?: (garmentId: string) => void;
}

export function Wardrobe({
  garments,
  wornGarmentId,
  dragGarmentId,
  phase,
  onBeginDrag,
  onQuickFit,
  registerCard,
  onImageError,
}: WardrobeProps) {
  const dragging = phase === 'dragging' || phase === 'near-model';

  return (
    <section className="card wardrobe-card" aria-label="衣柜">
      <div className="card-head">
        <div>
          <h2>
            衣柜 <span className="count-pill">{garments.length} 件</span>
          </h2>
          <p className="card-sub">按住衣服拖到 3D 模特身上，或点「试穿」直接上身</p>
        </div>
      </div>

      <div className="wardrobe-grid">
        {garments.map((garment) => {
          const isWorn = wornGarmentId === garment.id && (phase === 'worn' || phase === 'fitting');
          const isLifted = dragging && dragGarmentId === garment.id;
          return (
            <article
              key={garment.id}
              ref={(el) => registerCard?.(garment.id, el)}
              className={`garment-card${isWorn ? ' is-worn' : ''}${isLifted ? ' is-lifted' : ''}`}
              data-garment={garment.id}
              onPointerDown={(event) => onBeginDrag(event, garment)}
            >
              <div className="garment-visual" data-drag-visual>
                <img
                  src={garment.cardImage}
                  alt={garment.name}
                  draggable={false}
                  onError={() => onImageError?.(garment.id)}
                />
                <span className="garment-cat">{garment.category}</span>
                {isWorn && (
                  <span className="garment-worn">
                    <IconCheck width={13} height={13} /> 已上身
                  </span>
                )}
                <span className="garment-grip" aria-hidden="true">
                  <IconGrip width={16} height={16} />
                </span>
              </div>
              <div className="garment-meta">
                <div className="garment-title">
                  <h3>{garment.name}</h3>
                  <span className="garment-price">¥{garment.price}</span>
                </div>
                <div className="garment-sub">
                  <i className="swatch" style={{ background: garment.color }} />
                  {garment.colorName} · {garment.size} 码 · {garment.fabric.split(' · ')[0]}
                </div>
                <button
                  type="button"
                  className="garment-fit"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    onQuickFit(garment);
                  }}
                >
                  {isWorn ? '再穿一次' : '试穿'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
