import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateMemberDto {
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  username?: string;

  @IsString()
  @IsOptional()
  @MinLength(6)
  password?: string;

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
  @IsIn(['admin', 'teacher', 'student'])
  role?: 'admin' | 'teacher' | 'student';

  @IsString()
  @IsOptional()
  @IsIn(['principal', 'manager'])
  adminType?: 'principal' | 'manager';

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
