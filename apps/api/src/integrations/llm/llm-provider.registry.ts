import { Injectable, Logger } from '@nestjs/common';
import { FallbackMockAdapter } from './fallback-mock.adapter';
import { GeminiAdapter } from './gemini.adapter';
import { GigaChatAdapter } from './gigachat.adapter';
import {
  sanitizeProviderError,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmProvider,
  type LlmProviderCode,
  type LlmStreamChunk,
} from './llm-provider.interface';
import { OpenAiAdapter } from './openai.adapter';

const VALID_PROVIDERS: ReadonlySet<LlmProviderCode> = new Set([
  'openai',
  'gemini',
  'gigachat',
  'mock',
]);

@Injectable()
export class LlmProviderRegistry {
  private readonly logger = new Logger(LlmProviderRegistry.name);
  private readonly providers: Map<LlmProviderCode, LlmProvider>;

  constructor(
    private readonly openAiAdapter: OpenAiAdapter,
    private readonly geminiAdapter: GeminiAdapter,
    private readonly gigaChatAdapter: GigaChatAdapter,
    private readonly fallbackMockAdapter: FallbackMockAdapter,
  ) {
    this.providers = new Map<LlmProviderCode, LlmProvider>([
      ['openai', this.openAiAdapter],
      ['gemini', this.geminiAdapter],
      ['gigachat', this.gigaChatAdapter],
      ['mock', this.fallbackMockAdapter],
    ]);
  }

  getConfiguredProviderCode(): LlmProviderCode {
    const raw = (process.env.LLM_PROVIDER || process.env.AI_PROVIDER || 'mock')
      .trim()
      .toLowerCase() as LlmProviderCode;
    return VALID_PROVIDERS.has(raw) ? raw : 'mock';
  }

  resolveProvider(preferred?: LlmProviderCode): LlmProvider {
    const code = preferred ?? this.getConfiguredProviderCode();
    const candidate = this.providers.get(code);

    if (candidate && candidate.isConfigured()) {
      return candidate;
    }

    if (code !== 'mock') {
      this.logger.warn(
        `LLM provider "${code}" is not configured (missing ENV credentials); falling back to mock provider`,
      );
    }

    return this.fallbackMockAdapter;
  }

  getProviderByCode(code: LlmProviderCode): LlmProvider | undefined {
    return this.providers.get(code);
  }

  async completeWithFallback(
    request: LlmCompletionRequest,
    preferred?: LlmProviderCode,
  ): Promise<LlmCompletionResult> {
    const primary = this.resolveProvider(preferred);
    try {
      return await primary.complete(request);
    } catch (error) {
      if (primary.getProviderCode() === 'mock') {
        throw error;
      }
      this.logger.error(
        `LLM provider "${primary.getProviderCode()}" failed (${sanitizeProviderError(error)}); falling back to mock provider`,
      );
      return this.fallbackMockAdapter.complete(request);
    }
  }

  async *streamWithFallback(
    request: LlmCompletionRequest,
    preferred?: LlmProviderCode,
  ): AsyncGenerator<LlmStreamChunk, void, unknown> {
    const primary = this.resolveProvider(preferred);
    try {
      for await (const chunk of primary.streamComplete(request)) {
        yield chunk;
      }
    } catch (error) {
      if (primary.getProviderCode() === 'mock') {
        throw error;
      }
      this.logger.error(
        `LLM streaming provider "${primary.getProviderCode()}" failed (${sanitizeProviderError(error)}); falling back to mock provider`,
      );
      for await (const chunk of this.fallbackMockAdapter.streamComplete(request)) {
        yield chunk;
      }
    }
  }
}
