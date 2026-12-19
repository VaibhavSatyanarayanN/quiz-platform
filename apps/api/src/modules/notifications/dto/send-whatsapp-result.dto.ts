import { IsIn, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

export class SendWhatsAppResultDto {
  @IsUUID()
  @IsOptional()
  organizationId?: string;

  @IsUUID()
  @IsOptional()
  attemptId?: string;

  @IsString()
  phone: string;

  @IsString()
  studentName: string;

  @IsString()
  quizTitle: string;

  @IsNumber()
  score: number;

  @IsNumber()
  totalMarks: number;

  @IsNumber()
  percentage: number;

  @IsString()
  @IsOptional()
  resultUrl?: string;

  @IsString()
  @IsOptional()
  @IsIn(['en', 'hi'])
  language?: 'en' | 'hi';
}
