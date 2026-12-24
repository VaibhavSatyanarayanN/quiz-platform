import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { LiveSessionsService } from './live-sessions.service.js';

interface SocketSessionBinding {
  sessionId: string;
  role: 'host' | 'player';
  participantToken?: string;
}

const ALLOWED_WS_ORIGINS = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

@WebSocketGateway({
  namespace: '/live',
  cors: {
    origin: ALLOWED_WS_ORIGINS,
    credentials: true,
  },
})
export class LiveSessionsGateway implements OnGatewayDisconnect {
  private readonly logger = new Logger(LiveSessionsGateway.name);
  private readonly socketBindings = new Map<string, SocketSessionBinding>();

  @WebSocketServer()
  server?: Server;

  constructor(private readonly liveSessionsService: LiveSessionsService) {}

  private roomName(sessionId: string): string {
    return `session:${sessionId}`;
  }

  private hostRoomName(sessionId: string): string {
    return `session:${sessionId}:host`;
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const binding = this.socketBindings.get(client.id);
    if (!binding) return;
    this.socketBindings.delete(client.id);

    if (binding.role === 'player' && binding.participantToken) {
      try {
        await this.liveSessionsService.markParticipantConnected(
          binding.sessionId,
          binding.participantToken,
          false,
        );
        this.broadcastSessionUpdate(binding.sessionId, 'participants:updated');
      } catch (err) {
        this.logger.warn(
          `Disconnect cleanup failed for socket ${client.id}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }

  @SubscribeMessage('session:join')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      sessionId: string;
      role: 'host' | 'player';
      participantToken?: string;
    },
  ) {
    if (!payload?.sessionId) {
      return { ok: false, error: 'sessionId is required' };
    }

    await client.join(this.roomName(payload.sessionId));
    if (payload.role === 'host') {
      await client.join(this.hostRoomName(payload.sessionId));
    }

    this.socketBindings.set(client.id, {
      sessionId: payload.sessionId,
      role: payload.role === 'host' ? 'host' : 'player',
      participantToken: payload.participantToken,
    });

    if (payload.role === 'player' && payload.participantToken) {
      await this.liveSessionsService.markParticipantConnected(
        payload.sessionId,
        payload.participantToken,
        true,
      );
      this.broadcastSessionUpdate(payload.sessionId, 'participants:updated');
    }

    return { ok: true, sessionId: payload.sessionId };
  }

  @SubscribeMessage('answer:submit')
  async handleSubmitAnswer(
    @MessageBody()
    payload: {
      sessionId: string;
      participantToken: string;
      questionId: string;
      selectedOptionIds: string[];
      responseTimeMs?: number;
    },
  ) {
    try {
      const result = await this.liveSessionsService.submitAnswer(payload.sessionId, {
        participantToken: payload.participantToken,
        questionId: payload.questionId,
        selectedOptionIds: payload.selectedOptionIds,
        responseTimeMs: payload.responseTimeMs,
      });

      this.broadcastHostUpdate(payload.sessionId, 'answer:recorded');
      this.broadcastSessionUpdate(payload.sessionId, 'leaderboard:update');

      return { ok: true, data: result };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to submit live answer',
      };
    }
  }

  broadcastSessionUpdate(
    sessionId: string,
    event:
      | 'participants:updated'
      | 'session:start'
      | 'question:push'
      | 'question:reveal'
      | 'leaderboard:update'
      | 'session:end',
    meta?: Record<string, unknown>,
  ): void {
    if (!this.server) return;
    const payload = {
      sessionId,
      event,
      timestamp: Date.now(),
      ...(meta ?? {}),
    };
    this.server.to(this.roomName(sessionId)).emit(event, payload);
    this.server.to(this.roomName(sessionId)).emit('session:sync', payload);
  }

  broadcastHostUpdate(
    sessionId: string,
    event: 'answer:recorded' | 'participants:updated',
  ): void {
    if (!this.server) return;
    this.server.to(this.hostRoomName(sessionId)).emit(event, {
      sessionId,
      event,
      timestamp: Date.now(),
    });
  }
}
