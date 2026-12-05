import { Injectable } from '@nestjs/common';
import {
  estimateTokenCount,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmProvider,
  type LlmProviderCode,
  type LlmStreamChunk,
  type LlmToolCall,
} from './llm-provider.interface';

interface RubricCriterionHint {
  criterionId: string;
  title?: string;
  maxScore: number;
}

@Injectable()
export class FallbackMockAdapter implements LlmProvider {
  private readonly modelName = 'navi-mock-guap-v1';

  getProviderCode(): LlmProviderCode {
    return 'mock';
  }

  isConfigured(): boolean {
    return true;
  }

  private buildMockGradingJson(promptText: string): string {
    const criteria: RubricCriterionHint[] = [];
    const regex = /"criterionId"\s*:\s*"([^"]+)"[^}]*"maxScore"\s*:\s*([0-9]+(?:\.[0-9]+)?)/g;
    let match = regex.exec(promptText);
    while (match !== null) {
      const criterionId = match[1];
      const maxScoreRaw = match[2];
      if (criterionId && maxScoreRaw) {
        criteria.push({
          criterionId,
          maxScore: Number(maxScoreRaw),
        });
      }
      match = regex.exec(promptText);
    }

    const answerLength = promptText.length;
    const qualityRatio = answerLength > 400 ? 0.85 : answerLength > 150 ? 0.72 : 0.55;

    const scores = criteria.map((c) => {
      const computed = Math.min(c.maxScore, Math.max(0, Math.round(c.maxScore * qualityRatio)));
      return {
        criterionId: c.criterionId,
        score: computed,
        comment:
          computed >= c.maxScore * 0.75
            ? 'Критерий выполнен уверенно: ответ структурирован и соответствует требованиям задания ГУАП.'
            : 'Критерий выполнен частично: рекомендуется добавить конкретные аргументы и практические примеры.',
      };
    });

    const totalScore = scores.reduce((sum, item) => sum + item.score, 0);

    return JSON.stringify({
      scores,
      totalScore,
      overallFeedback:
        'Предварительная оценка сформирована в демонстрационном режиме (mock-провайдер). Работа демонстрирует базовое понимание темы; для повышения балла усильте аргументацию и проверку граничных случаев.',
      strengths: ['Логичная структура ответа', 'Соответствие основной теме задания'],
      improvements: [
        'Добавить более детальное обоснование решений',
        'Проверить полноту покрытия всех пунктов рубрики',
      ],
    });
  }

  private inferMockToolCalls(userMessage: string, availableTools: string[]): LlmToolCall[] {
    const lower = userMessage.toLowerCase();
    const calls: LlmToolCall[] = [];

    if (
      (lower.includes('профпроб') || lower.includes('курс') || lower.includes('попробовать')) &&
      availableTools.includes('recommend_trials')
    ) {
      calls.push({
        id: 'mock_tc_trials',
        name: 'recommend_trials',
        arguments: { limit: 3 },
      });
    }

    if (
      (lower.includes('поступ') ||
        lower.includes('аттестат') ||
        lower.includes('балл') ||
        lower.includes('шанс')) &&
      availableTools.includes('check_admission_chances')
    ) {
      calls.push({
        id: 'mock_tc_admission',
        name: 'check_admission_chances',
        arguments: {},
      });
    }

    if (
      (lower.includes('зарплат') || lower.includes('рынок') || lower.includes('ваканс')) &&
      availableTools.includes('get_salary_outlook')
    ) {
      calls.push({
        id: 'mock_tc_salary',
        name: 'get_salary_outlook',
        arguments: {},
      });
    }

    if (
      (lower.includes('план') || lower.includes('навык') || lower.includes('прокач')) &&
      availableTools.includes('build_skill_plan')
    ) {
      calls.push({
        id: 'mock_tc_skill_plan',
        name: 'build_skill_plan',
        arguments: {},
      });
    }

    if (
      (lower.includes('диагностик') || lower.includes('результат') || lower.includes('тест')) &&
      availableTools.includes('get_diagnostic_summary')
    ) {
      calls.push({
        id: 'mock_tc_diag',
        name: 'get_diagnostic_summary',
        arguments: {},
      });
    }

    if (
      (lower.includes('прогресс') || lower.includes('траектор') || lower.includes('сертификат')) &&
      availableTools.includes('get_learning_progress')
    ) {
      calls.push({
        id: 'mock_tc_progress',
        name: 'get_learning_progress',
        arguments: {},
      });
    }

    return calls.slice(0, 2);
  }

  private buildMockNaviReply(userMessage: string): string {
    const lower = userMessage.toLowerCase();

    if (lower.includes('поступ') || lower.includes('аттестат') || lower.includes('балл')) {
      return (
        'Я Нави — карьерный навигатор ГУАП. Чтобы точно оценить твои шансы на поступление в Колледж ГУАП (после 9 или 11 класса, по среднему баллу аттестата 3.00–5.00, бюджет и платное), я проверил актуальные проходные баллы и сопоставил их с твоим профилем. ' +
        'Открой калькулятор поступления или выбери интересующую специальность, чтобы сравнить проходные баллы по годам.'
      );
    }

    if (lower.includes('профпроб') || lower.includes('курс')) {
      return (
        'Отличная идея! Профпробы ГУАП помогают за пару часов примерить реальную профессию на практике и заработать XP в твою траекторию. ' +
        'Я подобрал для тебя подходящие профпробы на основе твоего профиля и уровня подготовки — выбери любую из карточек ниже.'
      );
    }

    if (lower.includes('план') || lower.includes('навык')) {
      return (
        'Я подготовил для тебя пошаговый план развития навыков на ближайшие недели с опорой на диагностику, учебные профпробы и целевые направления ГУАП. ' +
        'Начни с первого шага и отмечай прогресс в дорожной карте.'
      );
    }

    if (lower.includes('диагностик') || lower.includes('результат')) {
      return (
        'Твои результаты диагностики показывают сильные стороны и приоритетные треки в ГУАП. ' +
        'Рекомендую закрепить ведущее направление через профильную профпробу и проверить проходные баллы в разделе специальностей.'
      );
    }

    return (
      'Привет! Я Нави — твой ИИ-навигатор ГУАП (работаю в локальном демонстрационном режиме). ' +
      'Я могу разобрать результаты твоей диагностики, подобрать профпробы, оценить шансы поступления в ГУАП по 9/11 классу, рассказать о специальностях и зарплатах или собрать персональный план развития навыков. С чего начнём?'
    );
  }

  async complete(request: LlmCompletionRequest): Promise<LlmCompletionResult> {
    const startedAt = Date.now();
    const fullPrompt = request.messages.map((m) => m.content).join('\n');
    const promptTokens = estimateTokenCount(fullPrompt);

    if (request.responseFormat === 'json') {
      const text = this.buildMockGradingJson(fullPrompt);
      const completionTokens = estimateTokenCount(text);
      return {
        text,
        toolCalls: [],
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          estimatedCostUsd: 0,
        },
        latencyMs: Date.now() - startedAt,
        model: this.modelName,
        provider: 'mock',
        isMock: true,
        finishReason: 'stop',
      };
    }

    const lastUserMessage =
      [...request.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const hasToolResults = request.messages.some((m) => m.role === 'tool');
    const availableTools = (request.tools ?? []).map((t) => t.name);

    const toolCalls =
      !hasToolResults && availableTools.length > 0
        ? this.inferMockToolCalls(lastUserMessage, availableTools)
        : [];

    const text = toolCalls.length > 0 ? '' : this.buildMockNaviReply(lastUserMessage);
    const completionTokens = estimateTokenCount(text || JSON.stringify(toolCalls));

    return {
      text,
      toolCalls,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd: 0,
      },
      latencyMs: Date.now() - startedAt,
      model: this.modelName,
      provider: 'mock',
      isMock: true,
      finishReason: toolCalls.length > 0 ? 'tool_calls' : 'stop',
    };
  }

  async *streamComplete(
    request: LlmCompletionRequest,
  ): AsyncGenerator<LlmStreamChunk, void, unknown> {
    const result = await this.complete(request);
    const parts = result.text.split(/(\s+)/);
    for (const part of parts) {
      if (part) {
        yield {
          delta: part,
          done: false,
          model: result.model,
          provider: 'mock',
          isMock: true,
        };
      }
    }
    yield {
      delta: '',
      done: true,
      toolCalls: result.toolCalls,
      usage: result.usage,
      model: result.model,
      provider: 'mock',
      isMock: true,
    };
  }
}
