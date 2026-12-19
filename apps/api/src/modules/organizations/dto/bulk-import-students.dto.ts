import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class BulkImportStudentRowDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  username?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  parentPhone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  rollNumber?: string;

  @IsString()
  @IsOptional()
  classroomName?: string;

  @IsString()
  @IsOptional()
  password?: string;
}

export class BulkImportStudentsDto {
  @IsString()
  @IsOptional()
  csvText?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkImportStudentRowDto)
  @IsOptional()
  students?: BulkImportStudentRowDto[];

  @IsString()
  @IsOptional()
  classroomId?: string;

  @IsString()
  @IsOptional()
  @MinLength(6)
  defaultPassword?: string;
}

export interface BulkImportStudentCredentialDto {
  rowNumber: number;
  userId: string;
  username: string;
  email: string;
  phone: string | null;
  parentPhone: string | null;
  rollNumber: string | null;
  classroomName: string | null;
  tempPassword: string;
  status: 'created' | 'skipped';
  note?: string;
}

export interface BulkImportStudentErrorDto {
  rowNumber: number;
  name?: string;
  email?: string;
  phone?: string;
  reason: string;
}

export interface BulkImportStudentsResponseDto {
  totalProcessed: number;
  createdCount: number;
  skippedCount: number;
  failedCount: number;
  credentials: BulkImportStudentCredentialDto[];
  errors: BulkImportStudentErrorDto[];
}
