import { loadImage, measureDataUrl, readFileAsDataUrl, validateImageFile } from '../../lib/image';
import { detectForegroundBox, FALLBACK_BODY_BOX } from '../../lib/vision';
import type { GarmentInput, NormalizedBox, PersonDetection, PersonImage, TryOnTask } from '../../types';
import { composeTryOnResult } from './compose';
import { AiServiceError, type AiTryOnService, type DetectOptions, type TryOnOptions } from './types';

/**
 * Mock AI 试穿服务：完全在浏览器本地运行，不依赖外部服务。
 * - uploadPersonImage：真实的文件类型 / 大小校验 + 读取为 DataURL + 尺寸测量
 * - detectPerson：真实的像素前景分析（见 lib/vision.ts），并用分步定时器模拟处理进度
 * - tryOnGarment / getTryOnResult：带进度推进的任务队列，结果图由 Canvas 合成
 * 接口形状与 remoteAiService 完全一致，可随时切换。
 */

export interface MockAiConfig {
  /** 人物检测模拟耗时（ms） */
  detectMs: number;
  /** 试穿任务模拟耗时（ms） */
  tryOnMs: number;
  /** 全局时延倍率（测试时可调小） */
  latencyScale: number;
  /** 下一次 tryOn 任务是否模拟失败（故障演练） */
  failNextTryOn: boolean;
}

const DEFAULT_CONFIG: MockAiConfig = {
  detectMs: 900,
  tryOnMs: 2200,
  latencyScale: 1,
  failNextTryOn: false,
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cloneTask(task: TryOnTask): TryOnTask {
  return { ...task, personImage: { ...task.personImage } };
}

function easeOutCubic(t: number): number {
  const p = 1 - Math.min(1, Math.max(0, t));
  return 1 - p * p * p;
}

let taskSeq = 0;

export class MockAiService implements AiTryOnService {
  readonly provider = 'mock' as const;
  readonly label = 'Mock AI · 本地合成';

  config: MockAiConfig = { ...DEFAULT_CONFIG };

  private tasks = new Map<string, TryOnTask>();
  private tickers = new Map<string, ReturnType<typeof setInterval>>();
  private detections = new Map<string, PersonDetection>();
  private personSeq = 0;

  configure(partial: Partial<MockAiConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  reset(): void {
    for (const timer of this.tickers.values()) clearInterval(timer);
    this.tickers.clear();
    this.tasks.clear();
    this.detections.clear();
  }

  async uploadPersonImage(file: File | Blob, fileName?: string): Promise<PersonImage> {
    const name = fileName ?? (file instanceof File ? file.name : 'upload');
    const validation = validateImageFile({ name, type: file.type, size: file.size });
    if (!validation.ok) {
      throw new AiServiceError(validation.code, validation.message);
    }
    await sleep(160 * this.config.latencyScale);
    let dataUrl: string;
    try {
      dataUrl = await readFileAsDataUrl(file);
    } catch {
      throw new AiServiceError('READ_FAILED', '读取照片失败，请重新选择文件。');
    }
    let size: { width: number; height: number };
    try {
      size = await measureDataUrl(dataUrl);
    } catch {
      throw new AiServiceError('UNSUPPORTED_TYPE', '这张图片无法解码，请换一张 JPG / PNG / WebP 照片。');
    }
    if (!size.width || !size.height) {
      throw new AiServiceError('UNSUPPORTED_TYPE', '这张图片尺寸无效，请换一张照片。');
    }
    this.personSeq += 1;
    return {
      id: `person_${Date.now().toString(36)}_${this.personSeq}`,
      fileName: name,
      mimeType: file.type,
      size: file.size,
      dataUrl,
      width: size.width,
      height: size.height,
      createdAt: Date.now(),
    };
  }

  async detectPerson(image: PersonImage, options: DetectOptions = {}): Promise<PersonDetection> {
    const total = Math.max(60, this.config.detectMs * this.config.latencyScale);
    const steps: Array<{ until: number; progress: number }> = [
      { until: 0.18, progress: 0.12 },
      { until: 0.42, progress: 0.38 },
      { until: 0.68, progress: 0.66 },
      { until: 0.86, progress: 0.86 },
    ];
    const start = performance.now();
    for (const step of steps) {
      if (options.signal?.aborted) throw new AiServiceError('ABORTED', '已取消检测');
      await sleep(Math.max(10, step.until * total - (performance.now() - start)));
      if (options.signal?.aborted) throw new AiServiceError('ABORTED', '已取消检测');
      options.onProgress?.(step.progress);
    }

    let analysis;
    try {
      analysis = await this.analyzeForeground(image);
    } catch {
      throw new AiServiceError('DETECT_FAILED', '人物检测失败：图片无法解析，请换一张清晰的正面全身照。');
    }
    if (options.signal?.aborted) throw new AiServiceError('ABORTED', '已取消检测');
    await sleep(Math.max(10, total - (performance.now() - start)));
    options.onProgress?.(1);

    const box = analysis.box;
    const bodyRatio = Number((box.w / box.h).toFixed(3));
    const confidence = analysis.confidence;
    const methodLabel = analysis.method === 'foreground-analysis' ? '前景轮廓分析' : '默认全身框估算';
    const detection: PersonDetection = {
      personImageId: image.id,
      found: true,
      count: 1,
      bodyBox: box,
      coverage: analysis.coverage,
      confidence,
      pose: 'front',
      bodyRatio,
      method: analysis.method,
      summary: `检测到 1 位人物 · 正面站姿 · 置信度 ${Math.round(confidence * 100)}% · 体型比例 ${bodyRatio.toFixed(2)}（${methodLabel}）`,
    };
    this.detections.set(image.id, detection);
    return detection;
  }

  private async analyzeForeground(image: PersonImage) {
    const img = await loadImage(image.dataUrl);
    const w = 160;
    const h = Math.max(1, Math.round((w * (img.naturalHeight || image.height)) / (img.naturalWidth || image.width)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return { box: { ...FALLBACK_BODY_BOX }, coverage: 0, confidence: 0.4, method: 'fallback' as const };
    }
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    return detectForegroundBox({ data, width: w, height: h });
  }

  async tryOnGarment(personImage: PersonImage, garmentImage: GarmentInput, options: TryOnOptions = {}): Promise<TryOnTask> {
    if (options.signal?.aborted) throw new AiServiceError('ABORTED', '已取消试穿');
    await sleep(180 * this.config.latencyScale);
    taskSeq += 1;
    const now = Date.now();
    const task: TryOnTask = {
      id: `task_${now.toString(36)}_${taskSeq}`,
      personImage,
      garmentId: garmentImage.garmentId,
      status: 'queued',
      progress: 0,
      resultImage: null,
      error: null,
      createdAt: now,
      updatedAt: now,
      finishedAt: null,
    };
    this.tasks.set(task.id, task);
    this.startTicker(task, garmentImage);
    return cloneTask(task);
  }

  async getTryOnResult(taskId: string): Promise<TryOnTask> {
    const task = this.tasks.get(taskId);
    if (!task) throw new AiServiceError('TASK_NOT_FOUND', '试穿任务不存在或已过期，请重新生成。');
    return cloneTask(task);
  }

  private startTicker(task: TryOnTask, garment: GarmentInput): void {
    const scale = this.config.latencyScale;
    const willFail = this.config.failNextTryOn;
    if (willFail) this.config.failNextTryOn = false;
    const duration = Math.max(120, (willFail ? Math.min(this.config.tryOnMs, 1400) : this.config.tryOnMs) * scale);
    const startedAt = performance.now();
    let finalizing = false;

    const finish = async () => {
      const timer = this.tickers.get(task.id);
      if (timer) clearInterval(timer);
      this.tickers.delete(task.id);
      if (willFail) {
        this.patch(task, {
          status: 'failed',
          progress: Math.max(task.progress, 72),
          error: 'AI 试穿服务暂时不可用（故障演练），请稍后重试。',
          finishedAt: Date.now(),
        });
        return;
      }
      this.patch(task, { status: 'processing', progress: 96 });
      try {
        const detection = this.detections.get(task.personImage.id);
        const bodyBox: NormalizedBox = detection?.bodyBox ?? { ...FALLBACK_BODY_BOX };
        const resultImage = await composeTryOnResult(task.personImage, garment, bodyBox);
        this.patch(task, { status: 'succeeded', progress: 100, resultImage, finishedAt: Date.now() });
      } catch (error) {
        this.patch(task, {
          status: 'failed',
          error: error instanceof Error ? error.message : '生成试穿结果失败，请重试。',
          finishedAt: Date.now(),
        });
      }
    };

    const timer = setInterval(() => {
      if (finalizing) return;
      const elapsed = performance.now() - startedAt;
      const t = Math.min(1, elapsed / duration);
      if (t >= 1) {
        finalizing = true;
        void finish();
        return;
      }
      const progress = Math.round(easeOutCubic(t) * 94);
      this.patch(task, { status: progress > 6 ? 'processing' : 'queued', progress });
    }, 90);
    this.tickers.set(task.id, timer);
  }

  private patch(task: TryOnTask, partial: Partial<TryOnTask>): void {
    Object.assign(task, partial, { updatedAt: Date.now() });
  }
}
