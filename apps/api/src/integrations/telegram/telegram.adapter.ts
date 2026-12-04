import { Injectable, Logger } from '@nestjs/common';

export interface SendTelegramPayload {
  chatId: string;
  text: string;
  disableWebPagePreview?: boolean;
}

export interface TelegramDeliveryResult {
  delivered: boolean;
  provider: 'telegram-bot-api' | 'noop-fallback';
  telegramMessageId?: number;
  errorMessage?: string;
}

@Injectable()
export class TelegramAdapter {
  private readonly logger = new Logger(TelegramAdapter.name);
  private readonly botToken: string;

  constructor() {
    this.botToken = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  }

  isConfigured(): boolean {
    return this.botToken.length > 0 && process.env.NODE_ENV !== 'test';
  }

  async sendMessage(payload: SendTelegramPayload): Promise<TelegramDeliveryResult> {
    const cleanChatId = payload.chatId.replace(/^tg:/i, '').trim();
    if (!cleanChatId) {
      return {
        delivered: false,
        provider: 'noop-fallback',
        errorMessage: 'Telegram chatId is empty',
      };
    }

    if (!this.isConfigured()) {
      return {
        delivered: true,
        provider: 'noop-fallback',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`https://api.telegram.org/bot${this.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cleanChatId,
          text: payload.text.slice(0, 4000),
          disable_web_page_preview: payload.disableWebPagePreview ?? true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        return {
          delivered: false,
          provider: 'telegram-bot-api',
          errorMessage: `Telegram API HTTP ${response.status}`,
        };
      }

      const body = (await response.json()) as {
        ok?: boolean;
        result?: { message_id?: number };
      };

      return {
        delivered: Boolean(body.ok),
        provider: 'telegram-bot-api',
        telegramMessageId: body.result?.message_id,
      };
    } catch (error) {
      clearTimeout(timer);
      const message = error instanceof Error ? error.message : 'Telegram request error';
      this.logger.warn(`Telegram delivery degraded to noop fallback: ${message}`);
      return {
        delivered: false,
        provider: 'telegram-bot-api',
        errorMessage: message,
      };
    }
  }
}
