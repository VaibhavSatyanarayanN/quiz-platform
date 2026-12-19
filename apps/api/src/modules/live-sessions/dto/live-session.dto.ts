import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { LiveSessionMode } from '../entities/live-session.entity.js';

export class CreateLiveSessionDto {
  @IsUUID()
  quizId: string;

  @IsUUID()
  @IsOptional()
  quizVersionId?: string;

  @IsString()
  @IsOptional()
  @IsIn(['teacher_paced', 'classic_live'])
  mode?: LiveSessionMode;

  @IsInt()
  @Min(10)
  @Max(300)
  @IsOptional()
  questionTimeSeconds?: number;

  @IsBoolean()
  @IsOptional()
  speedBonusEnabled?: boolean;

  @IsBoolean()
  @IsOptional()
  showLeaderboard?: boolean;
}

export class JoinLiveSessionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  displayName: string;

  @IsUUID()
  @IsOptional()
  userId?: string;
}

export class SubmitLiveAnswerDto {
  @IsString()
  @IsNotEmpty()
  participantToken: string;

  @IsUUID()
  questionId: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  selectedOptionIds: string[];

  @IsInt()
  @Min(0)
  @Max(3600000)
  @IsOptional()
  responseTimeMs?: number;
}
