import { MockAiService } from './mockAiService';
import { RemoteAiService } from './remoteAiService';
import type { AiTryOnService } from './types';

/**
 * 试穿服务工厂：页面只从这里拿服务实例。
 * 默认 mock；在 .env.local 配置 VITE_AI_PROVIDER=remote 与 VITE_AI_API_BASE 后自动切到真实服务。
 */
export function createAiService(): AiTryOnService {
  const provider = (import.meta.env.VITE_AI_PROVIDER ?? 'mock').trim().toLowerCase();
  const base = (import.meta.env.VITE_AI_API_BASE ?? '').trim();
  if (provider === 'remote' && base) {
    return new RemoteAiService(base, import.meta.env.VITE_AI_API_KEY || undefined);
  }
  return new MockAiService();
}

export const aiService: AiTryOnService = createAiService();
export const aiServiceInfo = {
  provider: aiService.provider,
  label: aiService.label,
  isMock: aiService instanceof MockAiService,
};
