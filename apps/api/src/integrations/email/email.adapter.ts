import { randomUUID } from 'crypto';
import * as net from 'net';
import { Injectable, Logger } from '@nestjs/common';

export interface SendEmailPayload {
  to: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  provider: 'smtp' | 'console-fallback';
  messageId: string;
  errorMessage?: string;
}

@Injectable()
export class EmailAdapter {
  private readonly logger = new Logger(EmailAdapter.name);
  private readonly smtpHost: string;
  private readonly smtpPort: number;
  private readonly smtpUser: string;
  private readonly smtpFrom: string;
  private readonly sentFallbackLog: Array<{
    messageId: string;
    to: string;
    subject: string;
    textBody: string;
    sentAt: string;
  }> = [];

  constructor() {
    this.smtpHost = (process.env.SMTP_HOST ?? '').trim();
    this.smtpPort = Number.parseInt(process.env.SMTP_PORT ?? '1025', 10) || 1025;
    this.smtpUser = (process.env.SMTP_USER ?? '').trim();
    this.smtpFrom = process.env.SMTP_FROM ?? 'Career Navigator GUAP <noreply@example.org>';
  }

  isSmtpLiveConfigured(): boolean {
    if (process.env.NODE_ENV === 'test') {
      return false;
    }
    if (!this.smtpHost) {
      return false;
    }
    if (this.smtpHost === 'localhost' && !this.smtpUser) {
      return false;
    }
    return true;
  }

  getFallbackSentCount(): number {
    return this.sentFallbackLog.length;
  }

  getLatestFallbackEmail(to?: string):
    | {
        messageId: string;
        to: string;
        subject: string;
        textBody: string;
        sentAt: string;
      }
    | undefined {
    const normalizedTo = to?.trim().toLowerCase();
    for (let i = this.sentFallbackLog.length - 1; i >= 0; i -= 1) {
      const entry = this.sentFallbackLog[i];
      if (!entry) continue;
      if (!normalizedTo || entry.to.toLowerCase() === normalizedTo) {
        return entry;
      }
    }
    return undefined;
  }

  async sendEmail(payload: SendEmailPayload): Promise<EmailDeliveryResult> {
    const cleanTo = this.stripHeaderInjection(payload.to);
    const cleanSubject = this.stripHeaderInjection(payload.subject);
    const messageId = `msg_${randomUUID()}`;

    if (!cleanTo.includes('@')) {
      return {
        delivered: false,
        provider: 'console-fallback',
        messageId,
        errorMessage: 'Invalid recipient email address',
      };
    }

    if (!this.isSmtpLiveConfigured()) {
      this.recordFallbackDelivery(messageId, cleanSubject, cleanTo, payload.textBody);
      return {
        delivered: true,
        provider: 'console-fallback',
        messageId,
      };
    }

    try {
      await this.transmitMinimalSmtp({
        to: cleanTo,
        subject: cleanSubject,
        textBody: payload.textBody,
        messageId,
      });
      return {
        delivered: true,
        provider: 'smtp',
        messageId,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'SMTP delivery failed';
      this.logger.warn(`SMTP unavailable, falling back to console log (${messageId}): ${errMsg}`);
      this.recordFallbackDelivery(messageId, cleanSubject, cleanTo, payload.textBody);
      return {
        delivered: true,
        provider: 'console-fallback',
        messageId,
        errorMessage: errMsg,
      };
    }
  }

  private recordFallbackDelivery(
    messageId: string,
    subject: string,
    to: string,
    textBody: string,
  ): void {
    this.sentFallbackLog.push({
      messageId,
      to,
      subject,
      textBody,
      sentAt: new Date().toISOString(),
    });
    if (this.sentFallbackLog.length > 200) {
      this.sentFallbackLog.shift();
    }
    if (process.env.NODE_ENV !== 'test') {
      const maskedTo = this.maskEmail(to);
      this.logger.log(
        `[Email console-fallback] id=${messageId} to=${maskedTo} subject="${subject}"`,
      );
      if (process.env.NODE_ENV === 'development') {
        this.logger.log(`[Email console-fallback body] id=${messageId}\n${textBody}`);
      }
    }
  }

  private transmitMinimalSmtp(params: {
    to: string;
    subject: string;
    textBody: string;
    messageId: string;
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({
        host: this.smtpHost,
        port: this.smtpPort,
      });
      socket.setTimeout(3500);

      let settled = false;
      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) reject(err);
        else resolve();
      };

      socket.on('timeout', () => finish(new Error('SMTP connection timeout')));
      socket.on('error', (err) => finish(err));
      socket.once('connect', () => {
        const envelopeFrom = this.extractAngleAddress(this.smtpFrom);
        const rawMime = [
          `HELO career-navigator.local`,
          `MAIL FROM:<${envelopeFrom}>`,
          `RCPT TO:<${params.to}>`,
          `DATA`,
          `From: ${this.smtpFrom}`,
          `To: ${params.to}`,
          `Subject: ${params.subject}`,
          `Message-ID: <${params.messageId}@career-navigator.local>`,
          `Content-Type: text/plain; charset=utf-8`,
          ``,
          params.textBody.replace(/^\./gm, '..'),
          `.`,
          `QUIT`,
          ``,
        ].join('\r\n');
        socket.write(rawMime, () => finish());
      });
    });
  }

  private stripHeaderInjection(value: string): string {
    return value.replace(/[\r\n]+/g, ' ').trim();
  }

  private extractAngleAddress(fromHeader: string): string {
    const match = /<([^>]+)>/.exec(fromHeader);
    return (match?.[1] ?? fromHeader).trim();
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***';
    return `${local.slice(0, 1)}***@${domain}`;
  }
}
