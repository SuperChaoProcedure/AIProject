/**
 * 真人照片上传 → 人物检测 → 生成试穿结果 的流程状态机（纯函数 reducer）。
 *
 *   idle ─START─▶ validating ─VALIDATED─▶ detecting ─DETECTED─▶ ready
 *                                                  │               │
 *                                                  └─FAILED─▶ error ◀─TASK_FAILED─┐
 *                                                                  │              │
 *                                       TRYON_STARTED ─▶ generating ─TASK_UPDATE─▶ done
 */
import type { PersonDetection, PersonImage, TryOnTask } from '../types';

export type UploadStep = 'idle' | 'validating' | 'detecting' | 'ready' | 'generating' | 'done' | 'error';

export interface UploadFlowState {
  step: UploadStep;
  /** 每次上传自增，用来忽略过期请求的回调 */
  requestId: number;
  fileName: string | null;
  fileSize: number | null;
  previewUrl: string | null;
  personImage: PersonImage | null;
  detection: PersonDetection | null;
  detectionProgress: number;
  task: TryOnTask | null;
  error: string | null;
}

export const initialUploadFlow: UploadFlowState = {
  step: 'idle',
  requestId: 0,
  fileName: null,
  fileSize: null,
  previewUrl: null,
  personImage: null,
  detection: null,
  detectionProgress: 0,
  task: null,
  error: null,
};

export type UploadEvent =
  | { type: 'START'; requestId: number; fileName: string; fileSize: number }
  | { type: 'VALIDATED'; requestId: number; personImage: PersonImage }
  | { type: 'DETECT_PROGRESS'; requestId: number; progress: number }
  | { type: 'DETECTED'; requestId: number; detection: PersonDetection }
  | { type: 'RETRY_DETECT'; requestId: number }
  | { type: 'FAILED'; requestId: number; error: string }
  | { type: 'TRYON_STARTED'; task: TryOnTask }
  | { type: 'TASK_UPDATE'; task: TryOnTask }
  | { type: 'TASK_FAILED'; error: string }
  | { type: 'CLEAR_TASK' }
  | { type: 'CLEAR' };

export function uploadFlowReducer(state: UploadFlowState, event: UploadEvent): UploadFlowState {
  switch (event.type) {
    case 'START': {
      return {
        ...initialUploadFlow,
        step: 'validating',
        requestId: event.requestId,
        fileName: event.fileName,
        fileSize: event.fileSize,
      };
    }
    case 'VALIDATED': {
      if (event.requestId !== state.requestId) return state;
      return {
        ...state,
        step: 'detecting',
        personImage: event.personImage,
        previewUrl: event.personImage.dataUrl,
        fileName: event.personImage.fileName,
        fileSize: event.personImage.size,
        detection: null,
        detectionProgress: 0,
        task: null,
        error: null,
      };
    }
    case 'DETECT_PROGRESS': {
      if (event.requestId !== state.requestId || state.step !== 'detecting') return state;
      return { ...state, detectionProgress: Math.max(state.detectionProgress, Math.min(1, Math.max(0, event.progress))) };
    }
    case 'DETECTED': {
      if (event.requestId !== state.requestId) return state;
      return {
        ...state,
        step: 'ready',
        detection: event.detection,
        detectionProgress: 1,
        error: null,
      };
    }
    case 'RETRY_DETECT': {
      if (event.requestId !== state.requestId || !state.personImage || state.detection) return state;
      return { ...state, step: 'detecting', detectionProgress: 0, error: null };
    }
    case 'FAILED': {
      if (event.requestId !== state.requestId) return state;
      return { ...state, step: 'error', error: event.error };
    }
    case 'TRYON_STARTED': {
      return { ...state, step: 'generating', task: event.task, error: null };
    }
    case 'TASK_UPDATE': {
      if (!state.task || state.task.id !== event.task.id) return state;
      const task = event.task;
      let step: UploadStep = state.step;
      if (task.status === 'succeeded') step = 'done';
      else if (task.status === 'failed') step = 'error';
      else step = 'generating';
      return {
        ...state,
        step,
        task,
        error: task.status === 'failed' ? task.error ?? '试穿服务返回失败，请重试。' : null,
      };
    }
    case 'TASK_FAILED': {
      return { ...state, step: 'error', error: event.error };
    }
    case 'CLEAR_TASK': {
      // 脱下衣服：保留真人照片与检测结果，只清掉试穿结果
      if (!state.personImage || !state.detection) return state;
      return { ...state, step: 'ready', task: null, error: null };
    }
    case 'CLEAR': {
      return { ...initialUploadFlow, requestId: state.requestId };
    }
    default:
      return state;
  }
}

/** 整体进度（0..100），用于面板上的总进度条。 */
export function uploadOverallProgress(state: UploadFlowState): number {
  switch (state.step) {
    case 'idle':
      return 0;
    case 'validating':
      return 5;
    case 'detecting':
      return Math.round(10 + state.detectionProgress * 30);
    case 'ready':
      return 40;
    case 'generating':
      return Math.round(40 + ((state.task?.progress ?? 0) / 100) * 60);
    case 'done':
      return 100;
    case 'error':
      return state.task ? Math.round(40 + (state.task.progress / 100) * 60) : Math.round(10 + state.detectionProgress * 30);
    default:
      return 0;
  }
}

export function isUploadBusy(state: UploadFlowState): boolean {
  return state.step === 'validating' || state.step === 'detecting' || state.step === 'generating';
}
