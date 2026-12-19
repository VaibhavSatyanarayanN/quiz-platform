import { Body, Controller, Get, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { SendWhatsAppResultDto } from './dto/send-whatsapp-result.dto.js';
import { WhatsAppNotificationService } from './whatsapp-notification.service.js';

@Controller('notifications/whatsapp')
export class NotificationsController {
  constructor(private readonly whatsappService: WhatsAppNotificationService) {}

  @Get('status')
  getStatus() {
    return this.whatsappService.getProviderStatus();
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post('send-result')
  sendQuizResult(@Body() dto: SendWhatsAppResultDto) {
    return this.whatsappService.sendQuizResult({
      organizationId: dto.organizationId ?? null,
      attemptId: dto.attemptId ?? null,
      phone: dto.phone,
      studentName: dto.studentName,
      quizTitle: dto.quizTitle,
      score: dto.score,
      totalMarks: dto.totalMarks,
      percentage: dto.percentage,
      resultUrl: dto.resultUrl,
      language: dto.language ?? 'en',
    });
  }
}
