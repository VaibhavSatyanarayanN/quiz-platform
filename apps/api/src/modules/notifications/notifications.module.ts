import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationLog } from './entities/notification-log.entity.js';
import { WhatsAppNotificationService } from './whatsapp-notification.service.js';
import { NotificationsController } from './notifications.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([NotificationLog])],
  controllers: [NotificationsController],
  providers: [WhatsAppNotificationService],
  exports: [WhatsAppNotificationService],
})
export class NotificationsModule {}
