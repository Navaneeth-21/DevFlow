import type { WorkspaceRole } from '../../../../generated/prisma/client.js';

/** The signed-in person's membership in the workspace being accessed. */
export interface WorkspaceMembership {
  userId: string;
  role: WorkspaceRole;
}

/** Request after WorkspaceAccessGuard has added the membership. */
export interface WorkspaceMemberRequest {
  workspaceMembership: WorkspaceMembership;
}
