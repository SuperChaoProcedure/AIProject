import { Component, type ReactNode, type RefObject } from 'react';
import { DEFAULT_MODEL } from '../data/models';
import { Stage3D, type Stage3DProps } from '../three/Stage3D';
import { IconHand } from './icons';

interface StageProps extends Stage3DProps {
  stageWrapRef: RefObject<HTMLDivElement | null>;
  modelState: { status: 'loading' | 'ready' | 'error'; progress: number; error: string | null };
  personActive: boolean;
  canHoldCompare: boolean;
  onHoldCompare: (hold: boolean) => void;
  onRetryFit: () => void;
  onDismissError: () => void;
  onRetryModel: () => void;
  onResetCamera: () => void;
  error: string | null;
  showBefore: boolean;
  personLabel?: string;
  personSub?: string;
}

class StageErrorBoundary extends Component<{ onRetry: () => void; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="stage-fallback" role="alert">
          <strong>3D 场景渲染失败</strong>
          <p>{this.state.error.message || 'WebGL 渲染出现异常，请重试。'}</p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              this.setState({ error: null });
              this.props.onRetry();
            }}
          >
            重新加载 3D 场景
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/** 3D 模特展示区：WebGL Canvas + DOM 浮层（加载进度 / 落点反馈 / 错误态 / 视角提示）。 */
export function Stage(props: StageProps) {
  const {
    phase,
    modelState,
    personActive,
    person,
    canHoldCompare,
    showBefore,
    error,
    stageWrapRef,
    onHoldCompare,
    onRetryFit,
    onDismissError,
    onRetryModel,
    onResetCamera,
    onZoneChange,
    onModelProgress,
    onModelReady,
    onModelError,
    onGarmentError,
    onFittingDone,
    onStageGarmentPick,
    ...stage3d
  } = props;

  const dragging = phase === 'dragging' || phase === 'near-model';
  const near = phase === 'near-model';
  const showHint = phase === 'idle' && !props.wornGarmentId && modelState.status === 'ready';
  const personLabel = personActive && person ? '我的照片' : DEFAULT_MODEL.name;
  const personSub = personActive && person ? person.image.fileName : DEFAULT_MODEL.subtitle;

  return (
    <section className="card stage-card" aria-label="3D 模特展示区">
      <div className="stage-head">
        <div className="model-chip">
          <img
            className="model-avatar"
            src={personActive && person ? person.image.dataUrl : DEFAULT_MODEL.preview}
            alt=""
            draggable={false}
          />
          <div className="model-chip-text">
            <strong>{personLabel}</strong>
            <span>{personSub}</span>
          </div>
        </div>
        <div className="stage-head-actions">
          <button type="button" className="hold-compare" onClick={onResetCamera} title="把 3D 摄像机恢复到默认视角">
            重置视角
          </button>
          {canHoldCompare && (
            <button
              type="button"
              className={`hold-compare${showBefore ? ' is-holding' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                onHoldCompare(true);
              }}
              onPointerUp={() => onHoldCompare(false)}
              onPointerLeave={() => onHoldCompare(false)}
              onPointerCancel={() => onHoldCompare(false)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') onHoldCompare(true);
              }}
              onKeyUp={() => onHoldCompare(false)}
              onBlur={() => onHoldCompare(false)}
            >
              {showBefore ? '原图' : '按住看原图'}
            </button>
          )}
        </div>
      </div>

      <div className="stage-frame" style={{ ['--aspect' as string]: '0.72' }}>
        <div
          ref={stageWrapRef}
          className={`stage${near ? ' is-drop' : ''}${dragging ? ' is-dragging' : ''}${phase === 'fitting' ? ' is-fitting' : ''}`}
          data-phase={phase}
        >
          <StageErrorBoundary onRetry={onRetryModel}>
            <Stage3D
              {...stage3d}
              phase={phase}
              showBefore={showBefore}
              person={person}
              onModelProgress={onModelProgress}
              onModelReady={onModelReady}
              onModelError={onModelError}
              onGarmentError={onGarmentError}
              onFittingDone={onFittingDone}
              onZoneChange={onZoneChange}
              onStageGarmentPick={onStageGarmentPick}
            />
          </StageErrorBoundary>

          <span className="stage-3d-badge" aria-hidden="true">
            3D · WebGL
          </span>
          <span className="stage-cam-hint" aria-hidden="true">
            拖动空白处旋转 · 滚轮 / 双指缩放
          </span>

          {modelState.status === 'loading' && (
            <div className="stage-loading" role="status" aria-live="polite">
              <i className="spinner" />
              <strong>正在加载 3D 模特…</strong>
              <div className="stage-loading-bar" aria-hidden="true">
                <i style={{ width: `${Math.round(modelState.progress * 100)}%` }} />
              </div>
              <span>{Math.round(modelState.progress * 100)}%</span>
            </div>
          )}

          {modelState.status === 'error' && (
            <div className="stage-error" role="alert">
              <strong>3D 模特加载失败</strong>
              <p>{modelState.error ?? '模型资源不可用，请检查网络后重试。'}</p>
              <div className="stage-error-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={onRetryModel}>
                  重新加载
                </button>
              </div>
            </div>
          )}

          {dragging && modelState.status === 'ready' && (
            <div className={`drop-veil${near ? ' is-active' : ''}`} aria-hidden="true">
              <span className="drop-corner tl" />
              <span className="drop-corner tr" />
              <span className="drop-corner bl" />
              <span className="drop-corner br" />
              <span className="drop-badge">{near ? '松手，为她穿上' : '拖到 3D 模特身上'}</span>
            </div>
          )}

          {phase === 'fitting' && (
            <div className="fit-veil" aria-hidden="true">
              <span className="fit-scan" />
              <span className="fit-pill">
                <i className="spinner" />
                正在 3D 贴合身形…
              </span>
            </div>
          )}

          {showHint && !dragging && (
            <div className="stage-hint">
              <span className="stage-hint-icon">
                <IconHand />
              </span>
              <span>从衣柜里拖一件 3D 衣服过来</span>
            </div>
          )}

          {showBefore && <div className="before-flag">原图 · 未试穿</div>}

          {phase === 'error' && error && modelState.status !== 'error' && (
            <div className="stage-error" role="alert">
              <strong>试穿没有完成</strong>
              <p>{error}</p>
              <div className="stage-error-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={onRetryFit}>
                  重试
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onDismissError}>
                  关闭
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="stage-foot">
        {personActive
          ? '已换成你的照片：照片作为 3D 立牌站在场景里，拖拽或点击「试穿」仍会用 3D 服装贴合人体区域，并生成真人试穿结果图。'
          : '提示：从衣柜卡片按住拖到 3D 模特身上，松手播放 3D 穿衣动画；也可以直接拖动模特身上的衣服重新摆放。拖动空白处旋转视角，滚轮 / 双指缩放。'}
      </p>
    </section>
  );
}
