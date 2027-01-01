import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { PrismaModule } from '../../database/prisma/prisma.module.js';

import { InvitationsController } from './controllers/invitations.controller.js';
import { WorkspaceInvitationsController } from './controllers/workspace-invitations.controller.js';
import { WorkspacesController } from './controllers/workspaces.controller.js';
import { WorkspaceAccessGuard } from './guards/workspace-access.guard.js';
import { InvitationsService } from './services/invitations.service.js';
import { WorkspacesService } from './services/workspaces.service.js';

@Module({
  imports: [PrismaModule, PassportModule],
  controllers: [
    WorkspacesController,
    WorkspaceInvitationsController,
    InvitationsController,
  ],
  providers: [WorkspacesService, InvitationsService, WorkspaceAccessGuard],
  exports: [WorkspacesService, WorkspaceAccessGuard],
})
export class WorkspacesModule {}
