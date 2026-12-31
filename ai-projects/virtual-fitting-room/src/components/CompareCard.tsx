import { BeforeAfter } from './BeforeAfter';
import { IconCompare } from './icons';

interface CompareCardProps {
  beforeSrc: string;
  /** 3D 舞台截图（或真人试穿结果图）；上身完成后才生成 */
  afterSrc: string | null;
  aspect: number;
  hasWorn: boolean;
  afterLabel: string;
}

/** 试穿前后对比：前 = 3D 舞台未穿衣服的截图 / 真人原图；后 = 当前 3D 上身截图 / 真人试穿结果图。 */
export function CompareCard({ beforeSrc, afterSrc, aspect, hasWorn, afterLabel }: CompareCardProps) {
  if (!hasWorn) {
    return (
      <section className="card compare-card" aria-label="试穿前后对比">
        <div className="card-head">
          <h2>试穿对比</h2>
          <span className="card-sub">Before / After</span>
        </div>
        <div className="compare-empty">
          <span className="info-empty-icon">
            <IconCompare />
          </span>
          <p>为她穿上一件衣服后，这里会出现「试穿前 / 试穿后」的对比滑块。</p>
        </div>
      </section>
    );
  }

  if (!afterSrc) {
    return (
      <section className="card compare-card" aria-label="试穿前后对比">
        <div className="card-head">
          <h2>试穿对比</h2>
          <span className="card-sub">Before / After</span>
        </div>
        <div className="compare-empty">
          <span className="info-empty-icon">
            <IconCompare />
          </span>
          <p>正在截取 3D 试穿画面，稍等一下就能拖动滑块对比…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card compare-card" aria-label="试穿前后对比">
      <div className="card-head">
        <h2>试穿对比</h2>
        <span className="card-sub">拖动滑块查看前后变化</span>
      </div>
      <BeforeAfter
        before={<img className="frame-fill" src={beforeSrc} alt="试穿前" draggable={false} />}
        after={<img className="frame-fill" src={afterSrc} alt="试穿后" draggable={false} />}
        aspect={aspect}
        beforeLabel="试穿前"
        afterLabel={afterLabel}
      />
    </section>
  );
}
