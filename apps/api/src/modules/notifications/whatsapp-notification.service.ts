import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationLog } from './entities/notification-log.entity.js';
import { BillingService } from '../billing/billing.service.js';

export interface QuizResultWhatsAppPayload {
  organizationId?: string | null;
  attemptId?: string | null;
  phone: string;
  studentName: string;
  quizTitle: string;
  score: number;
  totalMarks: number;
  percentage: number;
  resultUrl?: string;
  language?: 'en' | 'hi';
}

export interface WhatsAppDispatchResult {
  sent: boolean;
  provider: 'meta_cloud' | 'webhook' | 'manual_wame';
  status: 'sent' | 'failed' | 'unconfigured';
  normalizedPhone: string;
  message: string;
  waMeUrl: string;
  errorMessage?: string;
}

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  // 10-digit Indian mobile numbers -> prepend country code 91
  if (digits.length === 10) {
    return `91${digits}`;
  }
  // Strip leading 0 from 11-digit local Indian numbers (e.g. 09876543210 -> 919876543210)
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function formatWhatsAppResultMessage(
  input: Omit<QuizResultWhatsAppPayload, 'organizationId' | 'attemptId' | 'phone'>,
): string {
  const pct = Number.isFinite(input.percentage) ? Number(input.percentage.toFixed(2)) : 0;
  const linkLine = input.resultUrl ? `\nReport: ${input.resultUrl}` : '';

  if (input.language === 'hi') {
    const hiLink = input.resultUrl ? `\nरिपोर्ट देखें: ${input.resultUrl}` : '';
    return [
      `Inquizia AI परीक्षा परिणाम`,
      `छात्र: ${input.studentName}`,
      `टेस्ट: ${input.quizTitle}`,
      `अंक: ${input.score} / ${input.totalMarks} (${pct}%)`,
    ].join('\n') + hiLink;
  }

  return [
    `Inquizia AI Test Result`,
    `Student: ${input.studentName}`,
    `Test: ${input.quizTitle}`,
    `Score: ${input.score} / ${input.totalMarks} (${pct}%)`,
  ].join('\n') + linkLine;
}

export function buildWaMeUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

@Injectable()
export class WhatsAppNotificationService {
  private readonly logger = new Logger(WhatsAppNotificationService.name);

  constructor(
    @Optional()
    @InjectRepository(NotificationLog)
    private readonly notificationLogRepository?: Repository<NotificationLog>,
    @Optional()
    private readonly configService?: ConfigService,
    @Optional()
    private readonly billingService?: BillingService,
  ) {}

  getProviderStatus(): {
    configured: boolean;
    provider: 'meta_cloud' | 'webhook' | 'manual_wame';
  } {
    const cloudToken = this.configService?.get<string>('WHATSAPP_CLOUD_TOKEN');
    const phoneNumberId = this.configService?.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    if (cloudToken && phoneNumberId) {
      return { configured: true, provider: 'meta_cloud' };
    }

    const webhookUrl = this.configService?.get<string>('WHATSAPP_WEBHOOK_URL');
    if (webhookUrl) {
      return { configured: true, provider: 'webhook' };
    }

    return { configured: false, provider: 'manual_wame' };
  }

  async sendQuizResult(payload: QuizResultWhatsAppPayload): Promise<WhatsAppDispatchResult> {
    const normalizedPhone = normalizeWhatsAppPhone(payload.phone);
    const message = formatWhatsAppResultMessage(payload);
    const waMeUrl = buildWaMeUrl(normalizedPhone, message);

    const { configured, provider } = this.getProviderStatus();

    if (!normalizedPhone) {
      return {
        sent: false,
        provider: 'manual_wame',
        status: 'failed',
        normalizedPhone: '',
        message,
        waMeUrl,
        errorMessage: 'Recipient phone number is missing or invalid.',
      };
    }

    if (!configured) {
      await this.recordLog({
        organizationId: payload.organizationId ?? null,
        attemptId: payload.attemptId ?? null,
        recipientPhone: normalizedPhone,
        provider: 'manual_wame',
        status: 'unconfigured',
        payload: {
          studentName: payload.studentName,
          quizTitle: payload.quizTitle,
          score: payload.score,
          totalMarks: payload.totalMarks,
          percentage: payload.percentage,
          language: payload.language ?? 'en',
        },
        errorMessage: null,
      });

      return {
        sent: false,
        provider: 'manual_wame',
        status: 'unconfigured',
        normalizedPhone,
        message,
        waMeUrl,
      };
    }

    try {
      if (provider === 'meta_cloud') {
        const token = this.configService!.get<string>('WHATSAPP_CLOUD_TOKEN')!;
        const phoneId = this.configService!.get<string>('WHATSAPP_PHONE_NUMBER_ID')!;
        const endpoint = `https://graph.facebook.com/v20.0/${phoneId}/messages`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'text',
            text: { preview_url: false, body: message },
          }),
        });

        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`Meta Cloud API error (${res.status}): ${errBody.slice(0, 300)}`);
        }
      } else if (provider === 'webhook') {
        const webhookUrl = this.configService!.get<string>('WHATSAPP_WEBHOOK_URL')!;
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: normalizedPhone,
            message,
            studentName: payload.studentName,
            quizTitle: payload.quizTitle,
            score: payload.score,
            totalMarks: payload.totalMarks,
            percentage: payload.percentage,
            resultUrl: payload.resultUrl,
            language: payload.language ?? 'en',
          }),
        });

        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`WhatsApp webhook error (${res.status}): ${errBody.slice(0, 300)}`);
        }
      }

      await this.recordLog({
        organizationId: payload.organizationId ?? null,
        attemptId: payload.attemptId ?? null,
        recipientPhone: normalizedPhone,
        provider,
        status: 'sent',
        payload: {
          studentName: payload.studentName,
          quizTitle: payload.quizTitle,
          score: payload.score,
          totalMarks: payload.totalMarks,
          percentage: payload.percentage,
        },
        errorMessage: null,
      });

      await this.billingService?.incrementWhatsAppUsage(payload.organizationId);

      return {
        sent: true,
        provider,
        status: 'sent',
        normalizedPhone,
        message,
        waMeUrl,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown WhatsApp dispatch error';
      this.logger.warn(`WhatsApp dispatch failed for ${normalizedPhone}: ${errorMessage}`);

      await this.recordLog({
        organizationId: payload.organizationId ?? null,
        attemptId: payload.attemptId ?? null,
        recipientPhone: normalizedPhone,
        provider,
        status: 'failed',
        payload: {
          studentName: payload.studentName,
          quizTitle: payload.quizTitle,
          score: payload.score,
          totalMarks: payload.totalMarks,
          percentage: payload.percentage,
        },
        errorMessage,
      });

      return {
        sent: false,
        provider,
        status: 'failed',
        normalizedPhone,
        message,
        waMeUrl,
        errorMessage,
      };
    }
  }

  private async recordLog(data: Partial<NotificationLog>): Promise<void> {
    if (!this.notificationLogRepository) return;
    try {
      const log = this.notificationLogRepository.create({
        channel: 'whatsapp',
        ...data,
      });
      await this.notificationLogRepository.save(log);
    } catch (err) {
      this.logger.warn(
        `Failed to persist notification log: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
