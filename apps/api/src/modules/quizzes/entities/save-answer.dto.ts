import {
  IsArray,
  IsObject,
  IsOptional,
  IsUUID,
} from 'class-validator';
import type { AnswerResponsePayload } from './answer.entity.js';

export class SaveAnswerDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  optionIds?: string[];

  @IsOptional()
  @IsObject()
  responsePayload?: AnswerResponsePayload | null;
}
