import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOrganizationCreatorDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @IsString()
  @IsOptional()
  @IsIn(['admin', 'teacher', 'student'])
  role?: 'admin' | 'teacher' | 'student';

  @IsString()
  @IsOptional()
  @IsIn(['principal', 'manager'])
  adminType?: 'principal' | 'manager';

  @IsString()
  @IsOptional()
  @MaxLength(50)
  rollNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  parentPhone?: string;
}
