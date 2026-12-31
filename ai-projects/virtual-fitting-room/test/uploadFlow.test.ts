import { describe, expect, it } from 'vitest';
import {
  initialUploadFlow,
  isUploadBusy,
  uploadFlowReducer,
  uploadOverallProgress,
  type UploadFlowState,
} from '../src/state/uploadFlow';
import type { PersonDetection, PersonImage, TryOnTask } from '../src/types';

const person: PersonImage = {
  id: 'p1',
  fileName: 'me.jpg',
  mimeType: 'image/jpeg',
  size: 120000,
  dataUrl: 'data:image/jpeg;base64,xxx',
  width: 900,
  height: 1200,
  createdAt: 1,
};

const detection: PersonDetection = {
  personImageId: 'p1',
  found: true,
  count: 1,
  bodyBox: { x: 0.3, y: 0.08, w: 0.36, h: 0.86 },
  coverage: 0.5,
  confidence: 0.9,
  pose: 'front',
  bodyRatio: 0.42,
  method: 'foreground-analysis',
  summary: 'ok',
};

const makeTask = (partial: Partial<TryOnTask> = {}): TryOnTask => ({
  id: 't1',
  personImage: person,
  garmentId: 'trench',
  status: 'queued',
  progress: 0,
  resultImage: null,
  error: null,
  createdAt: 1,
  updatedAt: 1,
  ...partial,
});

describe('uploadFlow', () => {
  it('完整流程：validating → detecting → ready → generating → done', () => {
    let s: UploadFlowState = initialUploadFlow;
    s = uploadFlowReducer(s, { type: 'START', requestId: 1, fileName: 'me.jpg', fileSize: 120000 });
    expect(s.step).toBe('validating');
    expect(isUploadBusy(s)).toBe(true);

    s = uploadFlowReducer(s, { type: 'VALIDATED', requestId: 1, personImage: person });
    expect(s.step).toBe('detecting');
    expect(s.previewUrl).toBe(person.dataUrl);

    s = uploadFlowReducer(s, { type: 'DETECT_PROGRESS', requestId: 1, progress: 0.5 });
    expect(s.detectionProgress).toBe(0.5);
    // 进度不会倒退
    s = uploadFlowReducer(s, { type: 'DETECT_PROGRESS', requestId: 1, progress: 0.2 });
    expect(s.detectionProgress).toBe(0.5);

    s = uploadFlowReducer(s, { type: 'DETECTED', requestId: 1, detection });
    expect(s.step).toBe('ready');
    expect(s.detection?.confidence).toBe(0.9);
    expect(isUploadBusy(s)).toBe(false);

    s = uploadFlowReducer(s, { type: 'TRYON_STARTED', task: makeTask() });
    expect(s.step).toBe('generating');

    s = uploadFlowReducer(s, { type: 'TASK_UPDATE', task: makeTask({ status: 'processing', progress: 60 }) });
    expect(s.step).toBe('generating');
    expect(s.task?.progress).toBe(60);

    s = uploadFlowReducer(s, { type: 'TASK_UPDATE', task: makeTask({ status: 'succeeded', progress: 100, resultImage: 'data:image/jpeg;base64,yyy' }) });
    expect(s.step).toBe('done');
    expect(uploadOverallProgress(s)).toBe(100);
    expect(s.task?.resultImage).toBeTruthy();
  });

  it('过期请求的回调被忽略（连续上传两张照片）', () => {
    let s = uploadFlowReducer(initialUploadFlow, { type: 'START', requestId: 1, fileName: 'a.jpg', fileSize: 1 });
    s = uploadFlowReducer(s, { type: 'START', requestId: 2, fileName: 'b.jpg', fileSize: 2 });
    const stale = uploadFlowReducer(s, { type: 'VALIDATED', requestId: 1, personImage: person });
    expect(stale).toBe(s);
    expect(stale.step).toBe('validating');
    expect(stale.fileName).toBe('b.jpg');
  });

  it('校验失败：error，且不产生预览', () => {
    let s = uploadFlowReducer(initialUploadFlow, { type: 'START', requestId: 1, fileName: 'a.txt', fileSize: 10 });
    s = uploadFlowReducer(s, { type: 'FAILED', requestId: 1, error: '只支持 JPG / PNG / WebP 图片' });
    expect(s.step).toBe('error');
    expect(s.error).toContain('JPG');
    expect(s.previewUrl).toBeNull();
    expect(s.personImage).toBeNull();
  });

  it('任务失败：error 并保留错误信息；重试成功后回到 done', () => {
    let s: UploadFlowState = { ...initialUploadFlow, requestId: 1, step: 'ready', personImage: person, detection, fileName: 'me.jpg' };
    s = uploadFlowReducer(s, { type: 'TRYON_STARTED', task: makeTask() });
    s = uploadFlowReducer(s, { type: 'TASK_UPDATE', task: makeTask({ status: 'failed', progress: 72, error: '服务暂时不可用' }) });
    expect(s.step).toBe('error');
    expect(s.error).toBe('服务暂时不可用');

    s = uploadFlowReducer(s, { type: 'TRYON_STARTED', task: makeTask({ id: 't2' }) });
    expect(s.step).toBe('generating');
    expect(s.error).toBeNull();
    s = uploadFlowReducer(s, { type: 'TASK_UPDATE', task: makeTask({ id: 't2', status: 'succeeded', progress: 100, resultImage: 'data:image/jpeg;base64,yyy' }) });
    expect(s.step).toBe('done');
  });

  it('脱下衣服只清结果，不清真人照片；CLEAR 才全部清空', () => {
    let s: UploadFlowState = { ...initialUploadFlow, requestId: 1, step: 'done', personImage: person, detection };
    s = uploadFlowReducer(s, { type: 'CLEAR_TASK' });
    expect(s.step).toBe('ready');
    expect(s.personImage).toBeTruthy();
    expect(s.detection).toBeTruthy();

    s = uploadFlowReducer(s, { type: 'CLEAR' });
    expect(s.step).toBe('idle');
    expect(s.personImage).toBeNull();
    expect(s.detection).toBeNull();
  });
});
