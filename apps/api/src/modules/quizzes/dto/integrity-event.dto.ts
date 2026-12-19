import {
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
} from 'class-validator';
import { IntegrityEventType } from '../enums/integrity-event-type.enum.js';
import { AttemptStatus } from '../enums/attempt-status.enum.js';

export class RecordIntegrityEventDto {
  @IsEnum(IntegrityEventType)
  eventType: IntegrityEventType;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class IntegrityEventItemDto {
  id: string;
  eventType: IntegrityEventType;
  metadata: Record<string, unknown> | null;
  occurredAt: Date;
}

export class RecordIntegrityEventResponseDto {
  attemptId: string;
  status: AttemptStatus;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  integrityFlagged: boolean;
  maxTabSwitches: number | null;
  autoSubmitted: boolean;
}
