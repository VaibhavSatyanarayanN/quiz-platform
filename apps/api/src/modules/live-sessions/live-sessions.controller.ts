import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { LiveSessionsService } from './live-sessions.service.js';
import { LiveSessionsGateway } from './live-sessions.gateway.js';
import {
  CreateLiveSessionDto,
  JoinLiveSessionDto,
  SubmitLiveAnswerDto,
} from './dto/live-session.dto.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { UserRole } from '../users/enums/user-role.enum.js';

@Controller('live-sessions')
export class LiveSessionsController {
  constructor(
    private readonly liveSessionsService: LiveSessionsService,
    private readonly liveSessionsGateway: LiveSessionsGateway,
  ) {}

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post()
  createSession(
    @Body() dto: CreateLiveSessionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.liveSessionsService.createSession(dto, user);
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Get('hosted')
  getHostedSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.liveSessionsService.getHostedSessions(user);
  }

  @Public()
  @Get('pin/:pinCode')
  getSessionByPin(@Param('pinCode') pinCode: string) {
    return this.liveSessionsService.getSessionByPin(pinCode);
  }

  @Public()
  @Post('pin/:pinCode/join')
  async joinSessionByPin(
    @Param('pinCode') pinCode: string,
    @Body() dto: JoinLiveSessionDto,
  ) {
    const joined = await this.liveSessionsService.joinSessionByPin(pinCode, dto);
    this.liveSessionsGateway.broadcastSessionUpdate(
      joined.sessionId,
      'participants:updated',
    );
    return joined;
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Get(':sessionId/host')
  getHostState(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.liveSessionsService.getHostState(sessionId, user);
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post(':sessionId/start')
  async startSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const state = await this.liveSessionsService.startSession(sessionId, user);
    this.liveSessionsGateway.broadcastSessionUpdate(sessionId, 'session:start', {
      currentQuestionIndex: state.currentQuestionIndex,
    });
    return state;
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post(':sessionId/reveal')
  async revealQuestion(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const state = await this.liveSessionsService.revealCurrentQuestion(sessionId, user);
    this.liveSessionsGateway.broadcastSessionUpdate(sessionId, 'question:reveal');
    return state;
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post(':sessionId/next')
  async nextQuestion(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const state = await this.liveSessionsService.nextQuestion(sessionId, user);
    const event = state.status === 'finished' ? 'session:end' : 'question:push';
    this.liveSessionsGateway.broadcastSessionUpdate(sessionId, event, {
      currentQuestionIndex: state.currentQuestionIndex,
    });
    return state;
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post(':sessionId/end')
  async endSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const state = await this.liveSessionsService.endSession(sessionId, user);
    this.liveSessionsGateway.broadcastSessionUpdate(sessionId, 'session:end');
    return state;
  }

  @Public()
  @Get(':sessionId/player')
  getPlayerState(
    @Param('sessionId') sessionId: string,
    @Query('token') queryToken: string | undefined,
    @Headers('x-participant-token') headerToken: string | undefined,
  ) {
    return this.liveSessionsService.getPlayerState(
      sessionId,
      headerToken || queryToken || '',
    );
  }

  @Public()
  @Post(':sessionId/answers')
  async submitAnswer(
    @Param('sessionId') sessionId: string,
    @Body() dto: SubmitLiveAnswerDto,
  ) {
    const res = await this.liveSessionsService.submitAnswer(sessionId, dto);
    this.liveSessionsGateway.broadcastHostUpdate(sessionId, 'answer:recorded');
    this.liveSessionsGateway.broadcastSessionUpdate(sessionId, 'leaderboard:update');
    return res;
  }
}
