import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LiveSession } from './entities/live-session.entity.js';
import { LiveParticipant } from './entities/live-participant.entity.js';
import { LiveResponse } from './entities/live-response.entity.js';
import { LiveSessionsService } from './live-sessions.service.js';
import { LiveSessionsGateway } from './live-sessions.gateway.js';
import { LiveSessionsController } from './live-sessions.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([LiveSession, LiveParticipant, LiveResponse]),
  ],
  controllers: [LiveSessionsController],
  providers: [LiveSessionsService, LiveSessionsGateway],
  exports: [LiveSessionsService],
})
export class LiveSessionsModule {}
