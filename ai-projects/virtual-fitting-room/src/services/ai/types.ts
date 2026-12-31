import type { GarmentInput, PersonDetection, PersonImage, TryOnTask } from '../../types';

/** 真实服务与 mock 服务共用的接口与错误类型。页面组件只依赖这里，不直接碰具体实现。 */

export type AiProvider = 'mock' | 'remote';

export interface DetectOptions {
  /** 检测进度回调（0..1） */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export interface TryOnOptions {
  signal?: AbortSignal;
}

export interface AiTryOnService {
  readonly provider: AiProvider;
  readonly label: string;

  /** 校验并接收用户上传的真人照片，返回可被后续接口引用的 PersonImage。 */
  uploadPersonImage(file: File | Blob, fileName?: string): Promise<PersonImage>;

  /** 人物检测：定位人体框、估算体型比例与置信度。 */
  detectPerson(image: PersonImage, options?: DetectOptions): Promise<PersonDetection>;

  /** 提交试穿任务：立即返回一个 queued/processing 的任务，结果通过 getTryOnResult 轮询。 */
  tryOnGarment(personImage: PersonImage, garmentImage: GarmentInput, options?: TryOnOptions): Promise<TryOnTask>;

  /** 查询试穿任务的最新状态（progress / resultImage / error）。 */
  getTryOnResult(taskId: string): Promise<TryOnTask>;
}

export type AiErrorCode =
  | 'EMPTY_FILE'
  | 'UNSUPPORTED_TYPE'
  | 'FILE_TOO_LARGE'
  | 'READ_FAILED'
  | 'DETECT_FAILED'
  | 'TASK_NOT_FOUND'
  | 'TASK_FAILED'
  | 'ABORTED'
  | 'REMOTE_ERROR'
  | 'REMOTE_NOT_CONFIGURED';

export class AiServiceError extends Error {
  readonly code: AiErrorCode;
  readonly status?: number;

  constructor(code: AiErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof AiServiceError && error.code === 'ABORTED';
}

export function errorMessage(error: unknown, fallback = '操作失败，请稍后重试。'): string {
  if (error instanceof AiServiceError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
