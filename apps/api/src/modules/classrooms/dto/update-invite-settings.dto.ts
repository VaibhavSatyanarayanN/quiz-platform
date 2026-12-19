import { IsBoolean } from 'class-validator';

export class UpdateInviteSettingsDto {
  @IsBoolean()
  inviteEnabled: boolean;
}
