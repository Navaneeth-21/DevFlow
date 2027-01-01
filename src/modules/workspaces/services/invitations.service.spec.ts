import { createHash } from 'crypto';

import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { InvitationsService } from './invitations.service.js';

type Mock = jest.Mock<(args: unknown) => Promise<unknown>>;

const mockResolving = (value: unknown): Mock =>
  jest.fn<(args: unknown) => Promise<unknown>>(() => Promise.resolve(value));

const owner = { userId: 'owner-id', role: 'OWNER' as const };
const admin = { userId: 'admin-id', role: 'ADMIN' as const };
const invitee = { userId: 'invitee-id', email: 'new@example.com' };

const usableInvitation = {
  id: 'invitation-id',
  workspaceId: 'workspace-id',
  email: invitee.email,
  role: 'MEMBER',
  expiresAt: new Date(Date.now() + 60_000),
  acceptedAt: null,
  revokedAt: null,
  workspace: { name: 'Acme', slug: 'acme', deletedAt: null },
  invitedBy: { firstName: 'Ada', lastName: 'Owner' },
};

describe('InvitationsService', () => {
  let invitations: Record<'updateMany' | 'create' | 'findUnique', Mock>;
  let members: Record<'findFirst' | 'findUnique' | 'create', Mock>;
  let service: InvitationsService;

  beforeEach(() => {
    invitations = {
      updateMany: mockResolving({ count: 1 }),
      create: mockResolving({ id: 'invitation-id' }),
      findUnique: mockResolving(usableInvitation),
    };
    members = {
      findFirst: mockResolving(null),
      findUnique: mockResolving(null),
      create: mockResolving({}),
    };

    const prisma = {
      workspaceInvitation: invitations,
      workspaceMember: members,
      $transaction: (run: (tx: unknown) => Promise<unknown>) => run(prisma),
    };
    const config = { getOrThrow: () => 'http://localhost:5173/' };

    service = new InvitationsService(prisma as never, config as never);
  });

  describe('create', () => {
    it('returns the link once and stores only a hash of its token', async () => {
      const { inviteUrl } = await service.create('workspace-id', owner, {
        email: 'New@Example.com',
      });

      const [address, token] = inviteUrl.split('#token=');
      expect(address).toBe('http://localhost:5173/invitations/accept');

      const { data } = invitations.create.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(data).toMatchObject({ email: 'new@example.com', role: 'MEMBER' });
      expect(data.tokenHash).toBe(
        createHash('sha256').update(token).digest('hex'),
      );
      expect(JSON.stringify(data)).not.toContain(token);
    });

    it('cancels an earlier pending invitation for the same person', async () => {
      await service.create('workspace-id', owner, { email: invitee.email });

      expect(invitations.updateMany).toHaveBeenCalledWith({
        where: {
          workspaceId: 'workspace-id',
          email: invitee.email,
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('lets owners, but not admins, invite admins', async () => {
      const dto = { email: invitee.email, role: 'ADMIN' as const };

      await expect(
        service.create('workspace-id', admin, dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(invitations.create).not.toHaveBeenCalled();

      await service.create('workspace-id', owner, dto);
      expect(invitations.create).toHaveBeenCalledTimes(1);
    });

    it('rejects someone who is already a member', async () => {
      members.findFirst = mockResolving({ userId: invitee.userId });

      await expect(
        service.create('workspace-id', owner, { email: invitee.email }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('accept', () => {
    it('adds the person with the invited role', async () => {
      await expect(service.accept('token', invitee)).resolves.toEqual({
        workspace: { id: 'workspace-id', name: 'Acme', slug: 'acme' },
        role: 'MEMBER',
      });

      expect(members.create).toHaveBeenCalledWith({
        data: {
          workspaceId: 'workspace-id',
          userId: invitee.userId,
          role: 'MEMBER',
        },
      });
    });

    it('rejects a different email address', async () => {
      await expect(
        service.accept('token', { ...invitee, email: 'other@example.com' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(members.create).not.toHaveBeenCalled();
    });

    it.each([
      ['used', { acceptedAt: new Date() }],
      ['cancelled', { revokedAt: new Date() }],
      ['expired', { expiresAt: new Date(Date.now() - 1000) }],
    ])('rejects a link that was %s', async (_state, change) => {
      invitations.findUnique = mockResolving({
        ...usableInvitation,
        ...change,
      });

      await expect(service.accept('token', invitee)).rejects.toBeInstanceOf(
        GoneException,
      );
      expect(members.create).not.toHaveBeenCalled();
    });

    it('rejects unknown links and links to deleted workspaces', async () => {
      invitations.findUnique = mockResolving(null);
      await expect(service.accept('token', invitee)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      invitations.findUnique = mockResolving({
        ...usableInvitation,
        workspace: { ...usableInvitation.workspace, deletedAt: new Date() },
      });
      await expect(service.accept('token', invitee)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('adds nobody when another request used the link first', async () => {
      invitations.updateMany = mockResolving({ count: 0 });

      await expect(service.accept('token', invitee)).rejects.toBeInstanceOf(
        GoneException,
      );
      expect(members.create).not.toHaveBeenCalled();
    });
  });
});
