import { IsEmail, IsIn, IsOptional, MaxLength } from 'class-validator';

import { WorkspaceRole } from '../../../../generated/prisma/client.js';

export class CreateInvitationDto {
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsOptional()
  @IsIn([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER], {
    message: 'Role must be ADMIN or MEMBER',
  })
  role?: WorkspaceRole;
}
