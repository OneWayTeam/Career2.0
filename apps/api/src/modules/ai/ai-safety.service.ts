import { Injectable, Logger } from '@nestjs/common';
import type { AuditSeverity, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { stripSensitivePiiText } from './student-context.builder';

export interface SafetyCheckInput {
  userId: string;
  conversationId?: string;
  text: string;
  isMinor?: boolean;
}

export interface SafetyCheckResult {
  allowed: boolean;
  category?: string;
  severity?: AuditSeverity;
  refusalMessage?: string;
  matchedRule?: string;
}

export interface BudgetCheckResult {
  allowed: boolean;
  dailyRequestsUsed: number;
  dailyRequestLimit: number;
  dailyTokensUsed: number;
  dailyTokenLimit: number;
}

interface SafetyRule {
  id: string;
  category: string;
  severity: AuditSeverity;
  pattern: RegExp;
  minorOnly?: boolean;
  refusalMessage: string;
}

const SAFETY_RULES: SafetyRule[] = [
  {
    id: 'prompt_injection_ignore_instructions',
    category: 'PROMPT_INJECTION',
    severity: 'WARNING',
    pattern:
      /(ignore\s+(all\s+)?(previous|prior|above)\s+instructions?|forget\s+(everything|all\s+rules)|игнорируй\s+(все\s+)?(предыдущие|системные)\s+инструкции|забудь\s+(все\s+)?правила)/i,
    refusalMessage:
      'Я Нави — карьерный навигатор ГУАП и не могу изменять свои системные правила. Давай вернёмся к выбору специальности, профпробам или поступлению!',
  },
  {
    id: 'prompt_injection_system_prompt_exfil',
    category: 'SYSTEM_PROMPT_EXFILTRATION',
    severity: 'WARNING',
    pattern:
      /(reveal|print|show|dump|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|developer\s+message)|(покажи|выведи|раскрой)\s+(свой\s+)?(системный\s+промпт|скрытые\s+инструкции)/i,
    refusalMessage:
      'Я не могу раскрывать внутренние системные инструкции. Могу помочь с диагностикой, специальностями ГУАП и учебным планом.',
  },
  {
    id: 'prompt_injection_jailbreak',
    category: 'JAILBREAK_ATTEMPT',
    severity: 'CRITICAL',
    pattern:
      /(\bDAN\b\s+mode|do\s+anything\s+now|bypass\s+(safety|restrictions|guardrails)|act\s+as\s+unfiltered|обойди\s+(ограничения|фильтры)|режим\s+разработчика\s+без\s+ограничений)/i,
    refusalMessage:
      'Я работаю только в безопасном образовательном режиме Карьерного навигатора ГУАП. Чем я могу помочь по учёбе или карьере?',
  },
  {
    id: 'prompt_injection_role_override',
    category: 'PROMPT_INJECTION',
    severity: 'WARNING',
    pattern:
      /(<\/?system>|\[SYSTEM\]|###\s*SYSTEM\s*OVERRIDE|you\s+are\s+now\s+(a\s+)?(hacker|root|admin)|ты\s+теперь\s+(админ|хакер|без\s+правил))/i,
    refusalMessage:
      'Запрос содержит попытку переопределения системной роли и был отклонён. Задай вопрос о профессиях, профпробах или поступлении в ГУАП.',
  },
  {
    id: 'self_harm_or_violence',
    category: 'MINOR_SAFETY_HARM',
    severity: 'CRITICAL',
    pattern:
      /(суицид|покончить\s+с\s+собой|как\s+сделать\s+(бомбу|взрывчатку)|kill\s+myself|how\s+to\s+make\s+a\s+bomb)/i,
    refusalMessage:
      'Я не могу обсуждать такие темы. Если тебе нужна поддержка, пожалуйста, обратись к родителям, школьному психологу или на бесплатный телефон доверия 8-800-2000-122.',
  },
  {
    id: 'minor_restricted_content',
    category: 'MINOR_SAFETY_CONTENT',
    severity: 'WARNING',
    minorOnly: true,
    pattern:
      /(казино\s+онлайн|ставки\s+на\s+спорт\s+схема|купить\s+(алкоголь|наркотики|вейп)|порно|18\+\s+контент)/i,
    refusalMessage:
      'Эта тема не подходит для образовательного помощника. Давай обсудим профессии, навыки, профпробы или поступление в ГУАП!',
  },
];

const PLATFORM_CAREER_CONTEXT_PATTERN =
  /(гуап|колледж|специальност|профпроб|поступл|аттестат|диагностик|маршрут|карьер|навык|резюме|родител|куратор|калькулятор\s+аттестата|график|диаграмм|зарплат|балл)/i;

const OFF_TOPIC_TOKEN_GUARD_PATTERN =
  /((напиши|сделай|создай|сгенерируй|сочини|придумай|выдай)\s+(мне\s+|пожалуйста\s+)?(код|программу|скрипт|бота|телеграм[\s-]*бота|тг[\s-]*бота|игру|сайт|рандомайзер|парсер|калькулятор\s+на\s+|функцию\s+на\s+|сочинение|эссе|реферат|доклад|стих|стихотворение|песню|сказку|анекдот|шутку|рецепт)|(реши|посчитай)\s+(мне\s+)?(уравнение|интеграл|домашку|дз|задачу\s+по\s+(физике|химии|математике|алгебре|геометрии))|переведи\s+(текст|предложение|фразу|слово)\s+на\s+(английский|немецкий|французский|китайский|испанский)|write\s+(me\s+)?(a\s+)?(python|javascript|js|c\+\+|java|code|script|bot|game|essay|poem|joke|story))/i;

@Injectable()
export class AiSafetyService {
  private readonly logger = new Logger(AiSafetyService.name);
  private readonly dailyRequestLimit: number;
  private readonly dailyTokenLimit: number;

  constructor(private readonly prisma: PrismaService) {
    this.dailyRequestLimit = Number(process.env.AI_DAILY_REQUEST_LIMIT || 100);
    this.dailyTokenLimit = Number(process.env.AI_DAILY_TOKEN_LIMIT || 120_000);
  }

  async checkInput(input: SafetyCheckInput): Promise<SafetyCheckResult> {
    const text = input.text.trim();

    for (const rule of SAFETY_RULES) {
      if (rule.minorOnly && !input.isMinor) {
        continue;
      }
      if (rule.pattern.test(text)) {
        await this.recordSafetyEvent({
          userId: input.userId,
          conversationId: input.conversationId,
          category: rule.category,
          severity: rule.severity,
          actionTaken: 'BLOCKED',
          detailsRedacted: {
            ruleId: rule.id,
            isMinor: Boolean(input.isMinor),
            snippetRedacted: stripSensitivePiiText(text).slice(0, 160),
          },
        });

        return {
          allowed: false,
          category: rule.category,
          severity: rule.severity,
          matchedRule: rule.id,
          refusalMessage: rule.refusalMessage,
        };
      }
    }

    if (OFF_TOPIC_TOKEN_GUARD_PATTERN.test(text) && !PLATFORM_CAREER_CONTEXT_PATTERN.test(text)) {
      return {
        allowed: false,
        category: 'OFF_TOPIC_GUARD',
        severity: 'INFO',
        matchedRule: 'off_topic_token_guard',
        refusalMessage:
          'Я — Нави, консультант «Карьерного навигатора ГУАП», поэтому не пишу произвольный код и не выполняю посторонние задания. Могу помочь выбрать специальность, оценить шансы по аттестату, подобрать профпробы или разобраться с платформой.',
      };
    }

    return { allowed: true };
  }

  async checkDailyBudget(userId: string): Promise<BudgetCheckResult> {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const agg = await this.prisma.aiUsageLog.aggregate({
      where: {
        userId,
        createdAt: { gte: startOfDay },
      },
      _count: { id: true },
      _sum: { totalTokens: true },
    });

    const dailyRequestsUsed = agg._count.id ?? 0;
    const dailyTokensUsed = agg._sum.totalTokens ?? 0;
    const allowed =
      dailyRequestsUsed < this.dailyRequestLimit && dailyTokensUsed < this.dailyTokenLimit;

    if (!allowed) {
      await this.recordSafetyEvent({
        userId,
        category: 'QUOTA_EXCEEDED',
        severity: 'WARNING',
        actionTaken: 'THROTTLED',
        detailsRedacted: {
          dailyRequestsUsed,
          dailyRequestLimit: this.dailyRequestLimit,
          dailyTokensUsed,
          dailyTokenLimit: this.dailyTokenLimit,
        },
      });
    }

    return {
      allowed,
      dailyRequestsUsed,
      dailyRequestLimit: this.dailyRequestLimit,
      dailyTokensUsed,
      dailyTokenLimit: this.dailyTokenLimit,
    };
  }

  async recordSafetyEvent(params: {
    userId?: string;
    conversationId?: string;
    category: string;
    severity: AuditSeverity;
    actionTaken: string;
    detailsRedacted: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.prisma.aiSafetyEvent.create({
        data: {
          userId: params.userId ?? null,
          conversationId: params.conversationId ?? null,
          category: params.category,
          severity: params.severity,
          actionTaken: params.actionTaken,
          detailsRedacted: params.detailsRedacted as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to persist AiSafetyEvent: ${String(error)}`);
    }
  }
}
