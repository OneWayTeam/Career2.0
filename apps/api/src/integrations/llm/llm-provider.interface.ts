export type LlmProviderCode = 'openai' | 'gemini' | 'gigachat' | 'mock';

export type LlmMessageRole = 'system' | 'user' | 'assistant' | 'tool';

export interface LlmToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LlmMessage {
  role: LlmMessageRole;
  content: string;
  name?: string;
  toolCallId?: string;
  toolCalls?: LlmToolCall[];
}

export interface LlmToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LlmCompletionRequest {
  messages: LlmMessage[];
  tools?: LlmToolDefinition[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json';
  timeoutMs?: number;
}

export interface LlmTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface LlmCompletionResult {
  text: string;
  toolCalls: LlmToolCall[];
  usage: LlmTokenUsage;
  latencyMs: number;
  model: string;
  provider: LlmProviderCode;
  isMock: boolean;
  finishReason?: string;
}

export interface LlmStreamChunk {
  delta: string;
  done: boolean;
  toolCalls?: LlmToolCall[];
  usage?: LlmTokenUsage;
  model?: string;
  provider?: LlmProviderCode;
  isMock?: boolean;
}

export interface LlmProvider {
  getProviderCode(): LlmProviderCode;
  isConfigured(): boolean;
  complete(request: LlmCompletionRequest): Promise<LlmCompletionResult>;
  streamComplete(request: LlmCompletionRequest): AsyncGenerator<LlmStreamChunk, void, unknown>;
}

export interface RetryFetchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  retryableStatuses?: number[];
}

const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 400;
const DEFAULT_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function sanitizeProviderError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, 'Basic [REDACTED]')
    .replace(/key=[A-Za-z0-9._-]+/gi, 'key=[REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]+/g, 'sk-[REDACTED]')
    .slice(0, 500);
}

export async function fetchWithRetryAndTimeout(
  url: string,
  init: RequestInit,
  options: RetryFetchOptions = {},
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const retryableStatuses = options.retryableStatuses ?? DEFAULT_RETRYABLE_STATUSES;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (response.ok || !retryableStatuses.includes(response.status) || attempt === maxRetries) {
        return response;
      }

      lastError = new Error(`Upstream HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw new Error(sanitizeProviderError(error));
      }
    } finally {
      clearTimeout(timer);
    }

    const backoffMs = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 100);
    await sleep(backoffMs);
  }

  throw new Error(sanitizeProviderError(lastError));
}

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.5));
}

export function estimateCostUsd(
  provider: LlmProviderCode,
  promptTokens: number,
  completionTokens: number,
): number {
  const rates: Record<LlmProviderCode, { inputPer1k: number; outputPer1k: number }> = {
    openai: { inputPer1k: 0.00015, outputPer1k: 0.0006 },
    gemini: { inputPer1k: 0.0001, outputPer1k: 0.0004 },
    gigachat: { inputPer1k: 0.0002, outputPer1k: 0.0004 },
    mock: { inputPer1k: 0, outputPer1k: 0 },
  };
  const rate = rates[provider];
  const cost =
    (promptTokens / 1000) * rate.inputPer1k + (completionTokens / 1000) * rate.outputPer1k;
  return Number(cost.toFixed(6));
}
