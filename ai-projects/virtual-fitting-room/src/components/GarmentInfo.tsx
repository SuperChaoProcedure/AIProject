import type { FittingPhase } from '../state/fittingMachine';
import type { Garment } from '../types';
import { IconSparkle } from './icons';

interface GarmentInfoProps {
  garment: Garment | null;
  phase: FittingPhase;
  wornGarmentId: string | null;
}

function statusOf(phase: FittingPhase, garment: Garment, wornGarmentId: string | null): { text: string; tone: 'on' | 'pending' | 'idle' } {
  if (phase === 'worn' && wornGarmentId === garment.id) return { text: '已上身', tone: 'on' };
  if (phase === 'fitting') return { text: '贴合中…', tone: 'pending' };
  if (phase === 'dragging' || phase === 'near-model') return { text: '拖拽中', tone: 'pending' };
  if (phase === 'error') return { text: '试穿未完成', tone: 'idle' };
  return { text: '待上身', tone: 'idle' };
}

export function GarmentInfo({ garment, phase, wornGarmentId }: GarmentInfoProps) {
  if (!garment) {
    return (
      <section className="card info-card" aria-label="当前衣服信息">
        <div className="card-head">
          <h2>当前试穿</h2>
          <span className="card-sub">Garment Details</span>
        </div>
        <div className="info-empty">
          <span className="info-empty-icon">
            <IconSparkle />
          </span>
          <p>还没有选中衣服。从衣柜里挑一件，看看面料、版型和上身状态。</p>
        </div>
      </section>
    );
  }

  const status = statusOf(phase, garment, wornGarmentId);

  return (
    <section className="card info-card" aria-label="当前衣服信息">
      <div className="card-head">
        <h2>当前试穿</h2>
        <span className={`status-tag status-${status.tone}`}>
          <i />
          {status.text}
        </span>
      </div>

      <div className="info-main">
        <img className="info-thumb" src={garment.cardImage} alt="" draggable={false} />
        <div className="info-text">
          <h3>{garment.name}</h3>
          <p className="info-en">{garment.nameEn}</p>
          <div className="info-tags">
            {garment.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </div>
        <div className="info-price">
          <strong>¥{garment.price}</strong>
          <span>
            {garment.category} · {garment.size} 码
          </span>
        </div>
      </div>

      <dl className="info-grid">
        <div>
          <dt>颜色</dt>
          <dd>
            <i className="swatch" style={{ background: garment.color }} />
            {garment.colorName}
          </dd>
        </div>
        <div>
          <dt>面料</dt>
          <dd>{garment.fabric}</dd>
        </div>
        <div className="span-2">
          <dt>版型</dt>
          <dd>{garment.fitNote}</dd>
        </div>
        <div className="span-2">
          <dt>设计说明</dt>
          <dd>{garment.description}</dd>
        </div>
      </dl>
    </section>
  );
}
