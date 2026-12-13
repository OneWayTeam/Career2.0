import { Injectable } from '@nestjs/common';
import {
  estimateCostUsd,
  fetchWithRetryAndTimeout,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmMessage,
  type LlmProvider,
  type LlmProviderCode,
  type LlmStreamChunk,
  type LlmToolCall,
} from './llm-provider.interface';

interface OpenAiToolCallPayload {
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}

interface OpenAiChatResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
      tool_calls?: OpenAiToolCallPayload[];
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

@Injectable()
export class OpenAiAdapter implements LlmProvider {
  private readonly defaultModel: string;
  private readonly baseUrl: string;

  constructor() {
    this.defaultModel = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
    this.baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(
      /\/+$/,
      '',
    );
  }

  getProviderCode(): LlmProviderCode {
    return 'openai';
  }

  isConfigured(): boolean {
    return Boolean(process.env.OPENAI_API_KEY?.trim());
  }

  private getApiKey(): string {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) {
      throw new Error('OPENAI_API_KEY is not configured in environment');
    }
    return key;
  }

  private mapMessages(messages: LlmMessage[]): Array<Record<string, unknown>> {
    return messages.map((msg) => {
      if (msg.role === 'tool') {
        return {
          role: 'tool',
          tool_call_id: msg.toolCallId ?? 'tool_call_0',
          content: msg.content,
        };
      }
      if (msg.role === 'assistant' && msg.toolCalls && msg.toolCalls.length > 0) {
        return {
          role: 'assistant',
          content: msg.content || null,
          tool_calls: msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.arguments),
            },
          })),
        };
      }
      return {
        role: msg.role,
        content: msg.content,
      };
    });
  }

  private buildBody(request: LlmCompletionRequest, stream: boolean): Record<string, unknown> {
    const model = request.model || this.defaultModel;
    const body: Record<string, unknown> = {
      model,
      messages: this.mapMessages(request.messages),
      temperature: request.temperature ?? 0.4,
      max_tokens: request.maxTokens ?? 1024,
      stream,
    };

    if (request.responseFormat === 'json') {
      body.response_format = { type: 'json_object' };
    }

    if (process.env.OPENAI_DISABLE_REASONING?.trim().toLowerCase() === 'true') {
      body.reasoning = { enabled: false };
    }

    if (request.tools && request.tools.length > 0) {
      body.tools = request.tools.map((tool) => ({
        type: 'function',
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      }));
      body.tool_choice = 'auto';
    }

    return body;
  }

  async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    const startedAt = Date.now();
    const apiKey = this.getApiKey();
    const model = request.model || this.defaultModel;

    const response = await fetchWithRetryAndTimeout(
      `${this.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(this.buildBody(request, false)),
      },
      { timeoutMs: request.timeoutMs },
    );

    if (!response.ok) {
      throw new Error(`OpenAI API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as OpenAiChatResponse;
    const choice = payload.choices?.[0];
    const text = choice?.message?.content ?? '';

    const toolCalls: LlmToolCall[] = (choice?.message?.tool_calls ?? [])
      .filter((tc) => Boolean(tc.function?.name))
      .map((tc, index) => {
        let parsedArgs: Record<string, unknown> = {};
        if (tc.function?.arguments) {
          try {
            const raw = JSON.parse(tc.function.arguments) as unknown;
            if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
              parsedArgs = raw as Record<string, unknown>;
            }
          } catch {
            parsedArgs = {};
          }
        }
        return {
          id: tc.id || `openai_tc_${index}`,
          name: tc.function!.name!,
          arguments: parsedArgs,
        };
      });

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
        estimatedCostUsd: estimateCostUsd('openai', promptTokens, completionTokens),
      },
      latencyMs: Date.now() - startedAt,
      model: payload.model || model,
      provider: 'openai',
      isMock: false,
      finishReason: choice?.finish_reason,
    };
  }

  async *streamComplete(
    request: LlmCompletionRequest,
  ): AsyncGenerator<LlmStreamChunk, void, unknown> {
    const apiKey = this.getApiKey();
    const model = request.model || this.defaultModel;

    const response = await fetchWithRetryAndTimeout(
      `${this.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(this.buildBody(request, true)),
      },
      { timeoutMs: request.timeoutMs ?? 45_000, maxRetries: 1 },
    );

    if (!response.ok || !response.body) {
      throw new Error(`OpenAI streaming API returned HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') {
            yield { delta: '', done: true, model, provider: 'openai', isMock: false };
            return;
          }
          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const delta = parsed.choices?.[0]?.delta?.content ?? '';
            if (delta) {
              yield { delta, done: false, model, provider: 'openai', isMock: false };
            }
          } catch {
            // Skip malformed SSE keepalive fragments
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    yield { delta: '', done: true, model, provider: 'openai', isMock: false };
  }
}
