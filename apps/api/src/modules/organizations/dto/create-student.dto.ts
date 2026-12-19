import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateOrgStudentDto {
  @ValidateIf((o: CreateOrgStudentDto) => !o.phone || Boolean(o.email))
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  tempPassword: string;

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
  classroomId?: string;
}
