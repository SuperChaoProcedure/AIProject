import type { FittingPhase } from '../state/fittingMachine';
import { PHASE_LABEL } from '../state/fittingMachine';
import { IconBookmark, IconDownload, IconReset, IconUndo } from './icons';

interface HeaderProps {
  phase: FittingPhase;
  canUndo: boolean;
  canExport: boolean;
  exporting: boolean;
  savedCount: number;
  onUndo: () => void;
  onReset: () => void;
  onSave: () => void;
  onDownload: () => void;
  onOpenLookbook: () => void;
}

export function StateBadge({ phase }: { phase: FittingPhase }) {
  return (
    <div className={`state-badge state-${phase}`} role="status" aria-live="polite">
      <i className="state-dot" />
      <span>{PHASE_LABEL[phase]}</span>
    </div>
  );
}

export function Header({
  phase,
  canUndo,
  canExport,
  exporting,
  savedCount,
  onUndo,
  onReset,
  onSave,
  onDownload,
  onOpenLookbook,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <div className="brand-text">
            <span className="brand-name">MIRRA</span>
            <span className="brand-sub">虚拟试衣间 · Virtual Fitting Room</span>
          </div>
        </div>

        <StateBadge phase={phase} />

        <nav className="header-actions" aria-label="试衣操作">
          <button type="button" className="btn btn-ghost" onClick={onUndo} disabled={!canUndo} title="撤销上一步">
            <IconUndo />
            <span>撤销</span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onReset} title="重置试穿">
            <IconReset />
            <span>重置</span>
          </button>
          <button type="button" className="btn btn-ghost btn-lookbook" onClick={onOpenLookbook} title="打开灵感册" aria-label={`打开灵感册，已保存 ${savedCount} 套`}>
            <IconBookmark />
            <span>灵感册</span>
            {savedCount > 0 && <em className="btn-count">{savedCount}</em>}
          </button>
          <button type="button" className="btn btn-ink" onClick={onSave} disabled={!canExport || exporting} title="保存当前造型到灵感册">
            <span>{exporting ? '处理中…' : '保存'}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onDownload} disabled={!canExport || exporting} title="下载试穿图">
            <IconDownload />
            <span>下载</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
