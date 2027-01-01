import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { WorkspaceRole } from '../../../../generated/prisma/client.js';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { WorkspaceRoles } from '../decorators/workspace-roles.decorator.js';
import { CreateInvitationDto } from '../dto/create-invitation.dto.js';
import { WorkspaceAccessGuard } from '../guards/workspace-access.guard.js';
import { InvitationsService } from '../services/invitations.service.js';

interface WorkspaceMemberRequest {
  workspaceMembership: {
    userId: string;
    role: WorkspaceRole;
  };
}

@Controller('workspaces/:workspaceId/invitations')
@UseGuards(JwtAuthGuard, WorkspaceAccessGuard)
@WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
export class WorkspaceInvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Post()
  create(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Req() request: WorkspaceMemberRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationsService.create(
      workspaceId,
      request.workspaceMembership,
      dto,
    );
  }

  @Get()
  findPending(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Query() query: PaginationDto,
  ) {
    return this.invitationsService.findPending(workspaceId, query);
  }

  @Delete(':invitationId')
  revoke(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
  ) {
    return this.invitationsService.revoke(workspaceId, invitationId);
  }
}
