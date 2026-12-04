import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import {
  estimateCostUsd,
  fetchWithRetryAndTimeout,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmProvider,
  type LlmProviderCode,
  type LlmStreamChunk,
  type LlmToolCall,
} from './llm-provider.interface';

interface GigaChatOAuthResponse {
  access_token?: string;
  expires_at?: number;
}

interface GigaChatCompletionResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string;
      function_call?: {
        name?: string;
        arguments?: Record<string, unknown> | string;
      };
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

@Injectable()
export class GigaChatAdapter implements LlmProvider {
  private readonly defaultModel: string;
  private readonly oauthUrl: string;
  private readonly apiUrl: string;
  private cachedToken: { value: string; expiresAtMs: number } | null = null;

  constructor() {
    this.defaultModel = process.env.GIGACHAT_MODEL?.trim() || 'GigaChat';
    this.oauthUrl =
      process.env.GIGACHAT_OAUTH_URL?.trim() || 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth';
    this.apiUrl = (
      process.env.GIGACHAT_API_URL?.trim() || 'https://gigachat.devices.sberbank.ru/api/v1'
    ).replace(/\/+$/, '');
  }

  getProviderCode(): LlmProviderCode {
    return 'gigachat';
  }

  isConfigured(): boolean {
    return Boolean(
      process.env.GIGACHAT_CLIENT_ID?.trim() && process.env.GIGACHAT_CLIENT_SECRET?.trim(),
    );
  }

  private async getAccessToken(timeoutMs?: number): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAtMs > Date.now() + 30_000) {
      return this.cachedToken.value;
    }

    const clientId = process.env.GIGACHAT_CLIENT_ID?.trim();
    const clientSecret = process.env.GIGACHAT_CLIENT_SECRET?.trim();
    const scope = process.env.GIGACHAT_SCOPE?.trim() || 'GIGACHAT_API_PERS';

    if (!clientId || !clientSecret) {
      throw new Error('GIGACHAT_CLIENT_ID / GIGACHAT_CLIENT_SECRET are not configured');
    }

    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const response = await fetchWithRetryAndTimeout(
      this.oauthUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          RqUID: randomUUID(),
          Authorization: `Basic ${basicAuth}`,
        },
        body: new URLSearchParams({ scope }).toString(),
      },
      { timeoutMs: timeoutMs ?? 15_000 },
    );

    if (!response.ok) {
      throw new Error(`GigaChat OAuth returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as GigaChatOAuthResponse;
    if (!payload.access_token) {
      throw new Error('GigaChat OAuth response missing access_token');
    }

    const expiresAtMs = payload.expires_at ?? Date.now() + 25 * 60 * 1000;
    this.cachedToken = { value: payload.access_token, expiresAtMs };
    return payload.access_token;
  }

  async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    const startedAt = Date.now();
    const token = await this.getAccessToken(request.timeoutMs);
    const model = request.model || this.defaultModel;

    const body: Record<string, unknown> = {
      model,
      messages: request.messages.map((msg) => ({
        role: msg.role === 'tool' ? 'function' : msg.role,
        content: msg.content,
      })),
      temperature: request.temperature ?? 0.4,
      max_tokens: request.maxTokens ?? 1024,
      stream: false,
    };

    if (request.tools && request.tools.length > 0) {
      body.functions = request.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      }));
      body.function_call = 'auto';
    }

    const response = await fetchWithRetryAndTimeout(
      `${this.apiUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      },
      { timeoutMs: request.timeoutMs },
    );

    if (!response.ok) {
      if (response.status === 401) {
        this.cachedToken = null;
      }
      throw new Error(`GigaChat API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as GigaChatCompletionResponse;
    const choice = payload.choices?.[0];
    const text = choice?.message?.content ?? '';

    const toolCalls: LlmToolCall[] = [];
    const fnCall = choice?.message?.function_call;
    if (fnCall?.name) {
      let args: Record<string, unknown> = {};
      if (typeof fnCall.arguments === 'string') {
        try {
          args = JSON.parse(fnCall.arguments) as Record<string, unknown>;
        } catch {
          args = {};
        }
      } else if (fnCall.arguments && typeof fnCall.arguments === 'object') {
        args = fnCall.arguments;
      }
      toolCalls.push({
        id: 'gigachat_tc_0',
        name: fnCall.name,
        arguments: args,
      });
    }

    const promptTokens = payload.usage?.prompt_tokens ?? 0;
    const completionTokens = payload.usage?.completion_tokens ?? 0;
    const totalTokens = payload.usage?.total_tokens ?? promptTokens + completionTokens;

    return {
      text,
      toolCalls,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd: estimateCostUsd('gigachat', promptTokens, completionTokens),
      },
      latencyMs: Date.now() - startedAt,
      model: payload.model || model,
      provider: 'gigachat',
      isMock: false,
      finishReason: choice?.finish_reason,
    };
  }

  async *streamComplete(
    request: LlmCompletionRequest,
  ): AsyncGenerator<LlmStreamChunk, void, unknown> {
    const result = await this.complete(request);
    const words = result.text.split(/(\s+)/);
    for (const chunk of words) {
      if (chunk) {
        yield {
          delta: chunk,
          done: false,
          model: result.model,
          provider: 'gigachat',
          isMock: false,
        };
      }
    }
    yield {
      delta: '',
      done: true,
      toolCalls: result.toolCalls,
      usage: result.usage,
      model: result.model,
      provider: 'gigachat',
      isMock: false,
    };
  }
}
