import { IsIn } from 'class-validator';

import { WorkspaceRole } from '../../../../generated/prisma/client.js';

export class UpdateMemberRoleDto {
  @IsIn([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER], {
    message: 'Role must be ADMIN or MEMBER',
  })
  role!: WorkspaceRole;
}
