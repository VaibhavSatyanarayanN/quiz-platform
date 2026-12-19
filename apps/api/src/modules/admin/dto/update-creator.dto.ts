import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateCreatorDto {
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
  @IsIn(['admin', 'teacher'])
  role?: 'admin' | 'teacher';

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
