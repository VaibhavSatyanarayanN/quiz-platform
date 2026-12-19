import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateFlashcardItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  front: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  back: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  hint?: string;
}

export class CreateFlashcardDeckDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  topic?: string;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  language?: string;

  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateFlashcardItemDto)
  @IsOptional()
  cards?: CreateFlashcardItemDto[];

  @IsBoolean()
  @IsOptional()
  generateWithAi?: boolean;

  @IsInt()
  @Min(3)
  @Max(30)
  @IsOptional()
  aiCardCount?: number;

  @IsString()
  @IsOptional()
  @MaxLength(6000)
  sourceText?: string;
}

export class ReviewFlashcardDto {
  @IsString()
  @IsIn(['learning', 'mastered'])
  mastery: 'learning' | 'mastered';
}

export class CreateReadingPassageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(15000)
  content: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  order?: number;
}

export class UpdateAccommodationsDto {
  @IsOptional()
  @IsIn([1, 1.5, 2, 'untimed'])
  timeMultiplier?: 1 | 1.5 | 2 | 'untimed';

  @IsOptional()
  @IsBoolean()
  ttsReadAloud?: boolean;

  @IsOptional()
  @IsIn([1, 1.15, 1.3])
  fontScale?: 1 | 1.15 | 1.3;
}
