import { createHash, randomBytes } from 'crypto';

import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Prisma, WorkspaceRole } from '../../../../generated/prisma/client.js';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';
import { PrismaService } from '../../../database/prisma/prisma.service.js';
import { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface.js';
import { CreateInvitationDto } from '../dto/create-invitation.dto.js';
import type { WorkspaceMembership } from '../interfaces/workspace-member-request.interface.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const invitationSelect = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  createdAt: true,
  invitedBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
} as const;

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async create(
    workspaceId: string,
    inviter: WorkspaceMembership,
    dto: CreateInvitationDto,
  ) {
    const email = dto.email.trim().toLowerCase();
    const role = dto.role ?? WorkspaceRole.MEMBER;

    if (role === WorkspaceRole.ADMIN && inviter.role !== WorkspaceRole.OWNER) {
      throw new ForbiddenException('Only workspace owners can invite admins');
    }

    const existingMember = await this.prisma.workspaceMember.findFirst({
      where: { workspaceId, user: { email } },
      select: { userId: true },
    });

    if (existingMember) {
      throw new ConflictException('This person is already a workspace member');
    }

    const token = randomBytes(32).toString('base64url');
    const now = new Date();

    try {
      const invitation = await this.prisma.$transaction(async (tx) => {
        // A new invitation replaces any earlier link for the same person.
        await tx.workspaceInvitation.updateMany({
          where: { workspaceId, email, acceptedAt: null, revokedAt: null },
          data: { revokedAt: now },
        });

        return tx.workspaceInvitation.create({
          data: {
            workspaceId,
            invitedById: inviter.userId,
            email,
            role,
            tokenHash: this.hashToken(token),
            expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS),
          },
          select: invitationSelect,
        });
      });

      return {
        invitation,
        // Shown once: only a hash of the token is stored.
        inviteUrl: this.buildInviteUrl(token),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This person was just invited. Please try again',
        );
      }

      throw error;
    }
  }

  async findPending(workspaceId: string, query: PaginationDto) {
    const now = new Date();
    const where = { workspaceId, acceptedAt: null, revokedAt: null };

    const [invitations, total] = await this.prisma.$transaction([
      this.prisma.workspaceInvitation.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: invitationSelect,
      }),
      this.prisma.workspaceInvitation.count({ where }),
    ]);

    return {
      invitations: invitations.map((invitation) => ({
        ...invitation,
        isExpired: invitation.expiresAt <= now,
      })),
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

  async revoke(workspaceId: string, invitationId: string) {
    const revoked = await this.prisma.workspaceInvitation.updateMany({
      where: {
        id: invitationId,
        workspaceId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    if (revoked.count === 0) {
      throw new NotFoundException('Pending invitation not found');
    }

    return { message: 'Invitation cancelled successfully' };
  }

  async preview(token: string) {
    const invitation = await this.findUsable(token);

    return {
      invitation: {
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        workspace: { name: invitation.workspace.name },
        invitedBy: invitation.invitedBy,
      },
    };
  }

  async accept(token: string, user: AuthenticatedUser) {
    const invitation = await this.findUsable(token);
    const { workspaceId, role } = invitation;

    if (invitation.email !== user.email.toLowerCase()) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const now = new Date();

      // Claim the invitation first, so two requests cannot both use it.
      const claimed = await tx.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });

      if (claimed.count !== 1) {
        throw new GoneException('This invitation is no longer available');
      }

      const existingMember = await tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: user.userId } },
        select: { userId: true },
      });

      if (existingMember) {
        throw new ConflictException(
          'You are already a member of this workspace',
        );
      }

      await tx.workspaceMember.create({
        data: { workspaceId, userId: user.userId, role },
      });
    });

    return {
      workspace: {
        id: workspaceId,
        name: invitation.workspace.name,
        slug: invitation.workspace.slug,
      },
      role,
    };
  }

  private async findUsable(token: string) {
    const invitation = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash: this.hashToken(token) },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        role: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        workspace: { select: { name: true, slug: true, deletedAt: true } },
        invitedBy: { select: { firstName: true, lastName: true } },
      },
    });

    if (!invitation || invitation.workspace.deletedAt) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.acceptedAt) {
      throw new GoneException('This invitation has already been used');
    }

    if (invitation.revokedAt) {
      throw new GoneException('This invitation was cancelled');
    }

    if (invitation.expiresAt <= new Date()) {
      throw new GoneException('This invitation has expired');
    }

    return invitation;
  }

  /** The token is long and random, so a fast hash is safe and searchable. */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** The token goes after "#" so browsers never send it to a web server. */
  private buildInviteUrl(token: string): string {
    const frontendUrl = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/+$/, '');

    return `${frontendUrl}/invitations/accept#token=${token}`;
  }
}
