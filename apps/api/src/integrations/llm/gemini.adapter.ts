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

interface GeminiPart {
  text?: string;
  functionCall?: {
    name?: string;
    args?: Record<string, unknown>;
  };
}

interface GeminiResponse {
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: GeminiPart[];
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

@Injectable()
export class GeminiAdapter implements LlmProvider {
  private readonly defaultModel: string;
  private readonly baseUrl: string;

  constructor() {
    this.defaultModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
    this.baseUrl = (
      process.env.GEMINI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com/v1beta'
    ).replace(/\/+$/, '');
  }

  getProviderCode(): LlmProviderCode {
    return 'gemini';
  }

  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
  }

  private getApiKey(): string {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) {
      throw new Error('GEMINI_API_KEY is not configured in environment');
    }
    return key;
  }

  private buildBody(request: LlmCompletionRequest): Record<string, unknown> {
    const systemMessages = request.messages.filter((m) => m.role === 'system');
    const conversationMessages = request.messages.filter((m) => m.role !== 'system');

    const contents = conversationMessages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const body: Record<string, unknown> = {
      contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Привет' }] }],
      generationConfig: {
        temperature: request.temperature ?? 0.4,
        maxOutputTokens: request.maxTokens ?? 1024,
        ...(request.responseFormat === 'json' ? { responseMimeType: 'application/json' } : {}),
      },
    };

    if (systemMessages.length > 0) {
      body.systemInstruction = {
        parts: [{ text: systemMessages.map((m) => m.content).join('\n\n') }],
      };
    }

    if (request.tools && request.tools.length > 0) {
      body.tools = [
        {
          functionDeclarations: request.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          })),
        },
      ];
    }

    return body;
  }

  async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    const startedAt = Date.now();
    const apiKey = this.getApiKey();
    const model = request.model || this.defaultModel;
    const url = `${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetchWithRetryAndTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.buildBody(request)),
      },
      { timeoutMs: request.timeoutMs },
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as GeminiResponse;
    const candidate = payload.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];

    const text = parts
      .map((part) => part.text ?? '')
      .filter(Boolean)
      .join('');

    const toolCalls: LlmToolCall[] = parts
      .filter((part) => Boolean(part.functionCall?.name))
      .map((part, index) => ({
        id: `gemini_tc_${index}`,
        name: part.functionCall!.name!,
        arguments: part.functionCall!.args ?? {},
      }));

    const promptTokens = payload.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = payload.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens = payload.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

    return {
      text,
      toolCalls,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd: estimateCostUsd('gemini', promptTokens, completionTokens),
      },
      latencyMs: Date.now() - startedAt,
      model,
      provider: 'gemini',
      isMock: false,
      finishReason: candidate?.finishReason,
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
          provider: 'gemini',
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
      provider: 'gemini',
      isMock: false,
    };
  }
}
