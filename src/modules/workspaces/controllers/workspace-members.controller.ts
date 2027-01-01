import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { WorkspaceRole } from '../../../../generated/prisma/client.js';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { WorkspaceRoles } from '../decorators/workspace-roles.decorator.js';
import { TransferOwnershipDto } from '../dto/transfer-ownership.dto.js';
import { UpdateMemberRoleDto } from '../dto/update-member-role.dto.js';
import { WorkspaceAccessGuard } from '../guards/workspace-access.guard.js';
import type { WorkspaceMemberRequest } from '../interfaces/workspace-member-request.interface.js';
import { MembersService } from '../services/members.service.js';

@Controller('workspaces/:workspaceId')
@UseGuards(JwtAuthGuard, WorkspaceAccessGuard)
export class WorkspaceMembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('members')
  findAll(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Query() query: PaginationDto,
  ) {
    return this.membersService.findAll(workspaceId, query);
  }

  @Patch('members/:userId')
  @WorkspaceRoles(WorkspaceRole.OWNER)
  updateRole(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membersService.updateRole(workspaceId, userId, dto.role);
  }

  @Delete('members/:userId')
  @WorkspaceRoles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  remove(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Req() request: WorkspaceMemberRequest,
  ) {
    return this.membersService.remove(
      workspaceId,
      userId,
      request.workspaceMembership,
    );
  }

  @Post('leave')
  @HttpCode(HttpStatus.OK)
  leave(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Req() request: WorkspaceMemberRequest,
  ) {
    return this.membersService.leave(workspaceId, request.workspaceMembership);
  }

  @Post('transfer-ownership')
  @HttpCode(HttpStatus.OK)
  @WorkspaceRoles(WorkspaceRole.OWNER)
  transferOwnership(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Req() request: WorkspaceMemberRequest,
    @Body() dto: TransferOwnershipDto,
  ) {
    return this.membersService.transferOwnership(
      workspaceId,
      request.workspaceMembership.userId,
      dto.userId,
    );
  }
}
