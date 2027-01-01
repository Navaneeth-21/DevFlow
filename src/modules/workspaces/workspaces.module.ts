import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { PrismaModule } from '../../database/prisma/prisma.module.js';

import { InvitationsController } from './controllers/invitations.controller.js';
import { WorkspaceInvitationsController } from './controllers/workspace-invitations.controller.js';
import { WorkspaceMembersController } from './controllers/workspace-members.controller.js';
import { WorkspacesController } from './controllers/workspaces.controller.js';
import { WorkspaceAccessGuard } from './guards/workspace-access.guard.js';
import { InvitationsService } from './services/invitations.service.js';
import { MembersService } from './services/members.service.js';
import { WorkspacesService } from './services/workspaces.service.js';

@Module({
  imports: [PrismaModule, PassportModule],
  controllers: [
    WorkspacesController,
    WorkspaceInvitationsController,
    WorkspaceMembersController,
    InvitationsController,
  ],
  providers: [
    WorkspacesService,
    InvitationsService,
    MembersService,
    WorkspaceAccessGuard,
  ],
  exports: [WorkspacesService, WorkspaceAccessGuard],
})
export class WorkspacesModule {}
