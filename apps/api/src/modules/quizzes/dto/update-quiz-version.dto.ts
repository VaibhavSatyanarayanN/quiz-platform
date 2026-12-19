import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpdateQuizVersionDto {
  @IsOptional()
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  timeLimitSeconds?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultNegativeMarks?: number;

  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @IsOptional()
  @IsBoolean()
  shuffleOptions?: boolean;

  @IsOptional()
  @IsBoolean()
  strictProctoringEnabled?: boolean;

  @IsOptional()
  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  maxTabSwitches?: number | null;
}
