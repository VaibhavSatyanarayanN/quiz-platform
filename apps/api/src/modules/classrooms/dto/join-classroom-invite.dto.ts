import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class JoinClassroomByInviteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ValidateIf((o: JoinClassroomByInviteDto) => !o.phone || Boolean(o.email))
  @IsEmail()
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
  @IsNotEmpty()
  @MinLength(6)
  password: string;
}
