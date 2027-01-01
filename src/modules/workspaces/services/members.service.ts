import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
  TaskActivityType,
  WorkspaceRole,
} from '../../../../generated/prisma/client.js';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';
import { PrismaService } from '../../../database/prisma/prisma.service.js';
import type { WorkspaceMembership } from '../interfaces/workspace-member-request.interface.js';

const memberSelect = {
  role: true,
  joinedAt: true,
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      avatarUrl: true,
      isActive: true,
    },
  },
} as const;

/**
 * Every workspace keeps an owner: the OWNER role only changes through
 * transferOwnership. Writes repeat the expected role in their filter, so a
 * role changed by another request at the same time is never overwritten.
 */
@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(workspaceId: string, query: PaginationDto) {
    const where = { workspaceId };

    const [members, total] = await this.prisma.$transaction([
      this.prisma.workspaceMember.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
        select: memberSelect,
      }),
      this.prisma.workspaceMember.count({ where }),
    ]);

    return {
      members,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        hasNextPage: query.page * query.limit < total,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  async updateRole(workspaceId: string, userId: string, role: WorkspaceRole) {
    const target = await this.findMember(workspaceId, userId);

    if (target.role === WorkspaceRole.OWNER) {
      throw new ConflictException(
        'Transfer ownership to change the role of the workspace owner',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.workspaceMember.updateMany({
        where: { workspaceId, userId, role: target.role },
        data: { role },
      });

      this.ensureChanged(updated.count);

      if (role === WorkspaceRole.MEMBER) {
        await this.cancelInvitations(tx, workspaceId, userId);
      }

      const member = await tx.workspaceMember.findUniqueOrThrow({
        where: { workspaceId_userId: { workspaceId, userId } },
        select: memberSelect,
      });

      return { member };
    });
  }

  async remove(
    workspaceId: string,
    userId: string,
    actor: WorkspaceMembership,
  ) {
    if (userId === actor.userId) {
      throw new ConflictException('Use the leave action to remove yourself');
    }

    const target = await this.findMember(workspaceId, userId);

    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('The workspace owner cannot be removed');
    }

    if (
      actor.role !== WorkspaceRole.OWNER &&
      target.role !== WorkspaceRole.MEMBER
    ) {
      throw new ForbiddenException('Only workspace owners can remove admins');
    }

    await this.endMembership(workspaceId, userId, target.role, actor.userId);

    return { message: 'Member removed successfully' };
  }

  async leave(workspaceId: string, actor: WorkspaceMembership) {
    if (actor.role === WorkspaceRole.OWNER) {
      throw new ConflictException(
        'Transfer ownership before leaving the workspace',
      );
    }

    await this.endMembership(
      workspaceId,
      actor.userId,
      actor.role,
      actor.userId,
    );

    return { message: 'You have left the workspace' };
  }

  async transferOwnership(
    workspaceId: string,
    ownerId: string,
    newOwnerId: string,
  ) {
    if (ownerId === newOwnerId) {
      throw new ConflictException('You already own this workspace');
    }

    const target = await this.findMember(workspaceId, newOwnerId);

    if (!target.user.isActive) {
      throw new ConflictException('The new owner must have an active account');
    }

    return this.prisma.$transaction(async (tx) => {
      // Step down first, so two transfers at once cannot both succeed.
      const steppedDown = await tx.workspaceMember.updateMany({
        where: { workspaceId, userId: ownerId, role: WorkspaceRole.OWNER },
        data: { role: WorkspaceRole.ADMIN },
      });

      this.ensureChanged(steppedDown.count);

      const promoted = await tx.workspaceMember.updateMany({
        where: { workspaceId, userId: newOwnerId },
        data: { role: WorkspaceRole.OWNER },
      });

      this.ensureChanged(promoted.count);

      // Admins cannot invite admins, so the previous owner's are cancelled.
      await this.cancelInvitations(
        tx,
        workspaceId,
        ownerId,
        WorkspaceRole.ADMIN,
      );

      const owner = await tx.workspaceMember.findUniqueOrThrow({
        where: { workspaceId_userId: { workspaceId, userId: newOwnerId } },
        select: memberSelect,
      });

      return { owner };
    });
  }

  private async findMember(workspaceId: string, userId: string) {
    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { role: true, user: { select: { isActive: true } } },
    });

    if (!member) {
      throw new NotFoundException('Workspace member not found');
    }

    return member;
  }

  /**
   * Removes the membership and what depends on it. Finished tasks keep their
   * assignee, so the record of who did the work is not lost.
   */
  private async endMembership(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    actorId: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const removed = await tx.workspaceMember.deleteMany({
        where: { workspaceId, userId, role },
      });

      this.ensureChanged(removed.count);

      await tx.teamMember.deleteMany({
        where: { userId, team: { workspaceId } },
      });

      const unassigned = await tx.task.updateManyAndReturn({
        where: {
          assigneeId: userId,
          status: { not: 'DONE' },
          project: { workspaceId },
        },
        data: { assigneeId: null },
        select: { id: true },
      });

      await tx.taskActivity.createMany({
        data: unassigned.map(({ id }) => ({
          taskId: id,
          actorId,
          type: TaskActivityType.UPDATED,
          field: 'assignee',
          oldValue: userId,
        })),
      });

      // Projects without a lead show that they need a new one.
      await tx.project.updateMany({
        where: { workspaceId, leadId: userId },
        data: { leadId: null },
      });

      await this.cancelInvitations(tx, workspaceId, userId);
    });
  }

  private async cancelInvitations(
    tx: Prisma.TransactionClient,
    workspaceId: string,
    invitedById: string,
    role?: WorkspaceRole,
  ) {
    await tx.workspaceInvitation.updateMany({
      where: {
        workspaceId,
        invitedById,
        acceptedAt: null,
        revokedAt: null,
        ...(role && { role }),
      },
      data: { revokedAt: new Date() },
    });
  }

  private ensureChanged(count: number) {
    if (count !== 1) {
      throw new ConflictException(
        'This membership was just changed. Please try again',
      );
    }
  }
}
