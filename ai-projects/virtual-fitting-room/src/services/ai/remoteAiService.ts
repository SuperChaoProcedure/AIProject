import type { GarmentInput, PersonDetection, PersonImage, TryOnTask } from '../../types';
import { AiServiceError, type AiTryOnService, type DetectOptions, type TryOnOptions } from './types';

/**
 * 真实 AI 试穿服务适配器（与 MockAiService 实现同一套 AiTryOnService 接口）。
 *
 * 启用方式：在 .env.local 里设置
 *   VITE_AI_PROVIDER=remote
 *   VITE_AI_API_BASE=https://your-service.example.com/v1
 *   VITE_AI_API_KEY=******（可选，作为 Authorization: Bearer 发送）
 *
 * 约定的 REST 接口（请求/响应 JSON 与 src/types 中的类型一一对应）：
 *   POST {base}/person-images                multipart/form-data: file
 *        → PersonImage { id, fileName, mimeType, size, dataUrl?, width, height, createdAt }
 *   POST {base}/person-images/{id}/detect    （空 body）
 *        → PersonDetection { personImageId, found, count, bodyBox, coverage, confidence, pose, bodyRatio, method, summary }
 *   POST {base}/try-on/tasks                 { personImageId, garmentId, garmentImage }
 *        → TryOnTask { id, garmentId, status, progress, resultImage, error, ... }
 *   GET  {base}/try-on/tasks/{id}
 *        → TryOnTask（status=queued|processing|succeeded|failed，progress 0..100）
 *
 * 接入真实服务时通常只需要改这个文件：把上面的字段映射到你的服务返回结构即可，
 * 页面组件、状态机、上传流程都不需要动。
 */
export class RemoteAiService implements AiTryOnService {
  readonly provider = 'remote' as const;
  readonly label = 'Remote AI · 真实服务';

  private readonly baseUrl: string;
  private readonly apiKey?: string;

  constructor(baseUrl: string, apiKey?: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.apiKey = apiKey;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.apiKey) headers.set('Authorization', `Bearer ${this.apiKey}`);
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new AiServiceError('ABORTED', '请求已取消');
      }
      throw new AiServiceError('REMOTE_ERROR', '无法连接试穿服务，请检查网络或服务地址。');
    }
    if (!response.ok) {
      let message = `试穿服务返回错误（${response.status}）`;
      try {
        const body = (await response.json()) as { message?: string; error?: string };
        message = body.message ?? body.error ?? message;
      } catch {
        /* 非 JSON 错误体，保留默认文案 */
      }
      throw new AiServiceError('REMOTE_ERROR', message, response.status);
    }
    return (await response.json()) as T;
  }

  async uploadPersonImage(file: File | Blob, fileName?: string): Promise<PersonImage> {
    const form = new FormData();
    const name = fileName ?? (file instanceof File ? file.name : 'upload');
    form.append('file', file, name);
    const result = await this.request<PersonImage>('/person-images', { method: 'POST', body: form });
    return { ...result, fileName: result.fileName || name };
  }

  async detectPerson(image: PersonImage, options: DetectOptions = {}): Promise<PersonDetection> {
    options.onProgress?.(0.3);
    const result = await this.request<PersonDetection>(
      `/person-images/${encodeURIComponent(image.id)}/detect`,
      { method: 'POST', signal: options.signal },
    );
    options.onProgress?.(1);
    return result;
  }

  async tryOnGarment(personImage: PersonImage, garmentImage: GarmentInput, options: TryOnOptions = {}): Promise<TryOnTask> {
    const task = await this.request<TryOnTask>('/try-on/tasks', {
      method: 'POST',
      signal: options.signal,
      body: JSON.stringify({
        personImageId: personImage.id,
        garmentId: garmentImage.garmentId,
        garmentImage,
      }),
    });
    return { ...task, personImage: task.personImage ?? personImage };
  }

  async getTryOnResult(taskId: string): Promise<TryOnTask> {
    return this.request<TryOnTask>(`/try-on/tasks/${encodeURIComponent(taskId)}`);
  }
}
