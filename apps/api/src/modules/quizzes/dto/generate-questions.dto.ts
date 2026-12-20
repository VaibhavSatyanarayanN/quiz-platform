import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { QuestionType } from '../enums/question-type.enum.js';
import { DifficultyLevel } from '../enums/difficulty-level.enum.js';

export class GenerateQuestionsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ValidateIf((o: GenerateQuestionsDto) => !o.title || o.topic !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  topic?: string;

  @IsInt()
  @Min(1)
  @Max(20)
  targetQuestionCount: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(QuestionType, { each: true })
  questionTypes: QuestionType[];

  @IsEnum(DifficultyLevel)
  difficulty: DifficultyLevel;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  bloomTaxonomyLevel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customInstructions?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  language?: string = 'en';
}
