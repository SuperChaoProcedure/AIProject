import { useRef, useState } from 'react';
import { ACCEPT_ATTR, formatBytes } from '../lib/image';
import type { UploadFlowState } from '../state/uploadFlow';
import { IconAlert, IconCamera, IconCheck, IconDownload, IconImage, IconSparkle, IconUpload } from './icons';

interface PersonPanelProps {
  upload: UploadFlowState;
  busy: boolean;
  progress: number;
  personActive: boolean;
  providerLabel: string;
  isMock: boolean;
  faultInjection: boolean;
  wornGarmentName: string | null;
  onPickFile: (file: File) => void;
  onUseSample: () => void;
  onRetry: () => void;
  onRestoreDefault: () => void;
  onDownloadResult: () => void;
  onToggleFault: (value: boolean) => void;
}

type StepState = 'pending' | 'active' | 'done' | 'error';

function StepIcon({ state }: { state: StepState }) {
  if (state === 'done') {
    return (
      <span className="step-icon step-done">
        <IconCheck width={13} height={13} />
      </span>
    );
  }
  if (state === 'active') {
    return (
      <span className="step-icon step-active">
        <i className="spinner" />
      </span>
    );
  }
  if (state === 'error') {
    return (
      <span className="step-icon step-error">
        <IconAlert width={13} height={13} />
      </span>
    );
  }
  return <span className="step-icon step-pending" />;
}

export function PersonPanel({
  upload,
  busy,
  progress,
  personActive,
  providerLabel,
  isMock,
  faultInjection,
  wornGarmentName,
  onPickFile,
  onUseSample,
  onRetry,
  onRestoreDefault,
  onDownloadResult,
  onToggleFault,
}: PersonPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { step, personImage, detection, task, error } = upload;
  const hasPerson = !!personImage;
  const isIdle = step === 'idle';
  const isDone = step === 'done';
  const taskSucceeded = task?.status === 'succeeded' && !!task.resultImage;
  const taskFailed = step === 'error' && !!task && !!personImage && !!detection;

  const validateState: StepState =
    step === 'validating' ? 'active' : hasPerson ? 'done' : step === 'error' ? 'error' : 'pending';
  const detectState: StepState =
    step === 'detecting' ? 'active' : detection ? 'done' : step === 'error' && hasPerson && !detection ? 'error' : 'pending';
  const tryOnState: StepState =
    step === 'generating'
      ? 'active'
      : isDone
        ? 'done'
        : taskFailed
          ? 'error'
          : step === 'ready'
            ? 'pending'
            : 'pending';

  const pick = () => inputRef.current?.click();

  const acceptFile = (file: File | null | undefined) => {
    if (!file) return;
    onPickFile(file);
  };

  return (
    <section className="card person-card" aria-label="真人试穿">
      <div className="card-head">
        <div>
          <h2>真人试穿</h2>
          <p className="card-sub">上传一张正面全身照，替换默认模特，看衣服穿在你自己身上的样子。</p>
        </div>
        <span className="provider-chip" title="当前使用的试穿服务">
          {providerLabel}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          acceptFile(file);
          event.target.value = '';
        }}
      />

      {!hasPerson && (isIdle || step === 'error') && (
        <div
          className={`upload-zone${dragOver ? ' is-over' : ''}${step === 'error' ? ' has-error' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            acceptFile(event.dataTransfer.files?.[0]);
          }}
        >
          <span className="upload-icon">
            <IconCamera width={22} height={22} />
          </span>
          <div className="upload-copy">
            <strong>把照片拖到这里，或点击上传</strong>
            <span>支持 JPG / PNG / WebP，不超过 8 MB；建议光线充足、正面站姿的全身照。</span>
          </div>
          {step === 'error' && error && (
            <div className="person-error" role="alert">
              <IconAlert width={16} height={16} />
              <div>
                <strong>这张照片没能用上</strong>
                <p>{error}</p>
              </div>
            </div>
          )}
          <div className="upload-actions">
            <button type="button" className="btn btn-primary" onClick={pick}>
              <IconUpload />
              <span>{step === 'error' ? '换一张照片' : '上传照片'}</span>
            </button>
            <button type="button" className="btn btn-ghost" onClick={onUseSample}>
              <IconSparkle />
              <span>用示例照片试试</span>
            </button>
          </div>
        </div>
      )}

      {hasPerson && (
        <div className="person-flow">
          {personImage && (
            <div className="person-preview">
              <div className="person-thumb">
                <img src={personImage.dataUrl} alt="上传的真人照片预览" draggable={false} />
                <span className="person-thumb-tag">{personActive ? '当前模特' : '原图'}</span>
              </div>
              <div className="person-meta">
                <strong title={personImage.fileName}>{personImage.fileName}</strong>
                <span>
                  {formatBytes(personImage.size)} · {personImage.width} × {personImage.height}
                </span>
                <div className="person-meta-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={pick}>
                    <IconImage width={15} height={15} />
                    <span>重新上传</span>
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={onRestoreDefault} disabled={!personActive && isDone}>
                    <span>恢复默认模特</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {(hasPerson || busy) && (
            <ol className="flow-steps" aria-label="处理进度">
              <li className={`flow-step step-${validateState}`}>
                <StepIcon state={validateState} />
                <div>
                  <strong>校验图片</strong>
                  <span>{validateState === 'active' ? '检查格式与大小…' : validateState === 'error' ? '文件未通过校验' : '格式与大小符合要求'}</span>
                </div>
              </li>
              <li className={`flow-step step-${detectState}`}>
                <StepIcon state={detectState} />
                <div>
                  <strong>人物检测</strong>
                  <span>
                    {detectState === 'active'
                      ? `分析前景轮廓 ${Math.round(upload.detectionProgress * 100)}%`
                      : detectState === 'done'
                        ? '已定位人体区域与体型比例'
                        : detectState === 'error'
                          ? '人物检测没有成功'
                          : '等待中'}
                  </span>
                </div>
              </li>
              <li className={`flow-step step-${tryOnState}`}>
                <StepIcon state={tryOnState} />
                <div>
                  <strong>生成试穿结果</strong>
                  <span>
                    {tryOnState === 'active'
                      ? `3D 服装贴合中 ${task?.progress ?? 0}%`
                      : tryOnState === 'done'
                        ? '真人试穿结果已生成'
                        : tryOnState === 'error'
                          ? '生成失败，可重试'
                          : wornGarmentName
                            ? '准备生成…'
                            : '穿上一件衣服后自动生成'}
                  </span>
                </div>
              </li>
            </ol>
          )}

          {busy && (
            <div className="flow-progress" aria-hidden="true">
              <div className="flow-progress-bar" style={{ width: `${progress}%` }} />
              <span>{progress}%</span>
            </div>
          )}

          {detection && (
            <div className="detect-card">
              <span className="detect-badge">
                <IconCheck width={12} height={12} /> 人物检测
              </span>
              <p>{detection.summary}</p>
            </div>
          )}

          {taskFailed && error && (
            <div className="person-error" role="alert">
              <IconAlert width={16} height={16} />
              <div>
                <strong>试穿结果生成失败</strong>
                <p>{error}</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
                  重试
                </button>
              </div>
            </div>
          )}

          {taskSucceeded && task?.resultImage && (
            <div className="result-card">
              <div className="result-head">
                <strong>试穿结果{task.garmentId ? ` · ${wornGarmentName ?? ''}` : ''}</strong>
                <button type="button" className="btn btn-ink btn-sm" onClick={onDownloadResult}>
                  <IconDownload width={15} height={15} />
                  <span>下载结果图</span>
                </button>
              </div>
              <div className="result-image">
                <img src={task.resultImage} alt="真人试穿结果" draggable={false} />
              </div>
            </div>
          )}

          {step === 'ready' && !wornGarmentName && (
            <p className="flow-note">你的照片已就位。现在从衣柜里拖一件衣服上身，就会自动生成真人试穿结果。</p>
          )}
        </div>
      )}

      {isMock && (
        <label className="fault-switch" title="打开后，下一次试穿生成会模拟失败，用于检查错误提示与重试流程">
          <input
            type="checkbox"
            checked={faultInjection}
            onChange={(event) => onToggleFault(event.target.checked)}
          />
          <span className="fault-track" aria-hidden="true">
            <i />
          </span>
          <span>故障演练：下一次生成模拟失败</span>
        </label>
      )}
    </section>
  );
}
