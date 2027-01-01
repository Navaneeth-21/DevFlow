import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InvitationTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token!: string;
}
