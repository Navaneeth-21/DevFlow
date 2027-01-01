import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { MembersService } from './members.service.js';

type Mock = jest.Mock<(args: unknown) => Promise<unknown>>;

const mockResolving = (value: unknown): Mock =>
  jest.fn<(args: unknown) => Promise<unknown>>(() => Promise.resolve(value));

const WORKSPACE = 'workspace-id';
const owner = { userId: 'owner-id', role: 'OWNER' as const };
const admin = { userId: 'admin-id', role: 'ADMIN' as const };
const member = { userId: 'member-id', role: 'MEMBER' as const };

describe('MembersService', () => {
  let members: Record<
    'findUnique' | 'findUniqueOrThrow' | 'updateMany' | 'deleteMany',
    Mock
  >;
  let teamMembers: Record<'deleteMany', Mock>;
  let tasks: Record<'updateManyAndReturn', Mock>;
  let activities: Record<'createMany', Mock>;
  let projects: Record<'updateMany', Mock>;
  let invitations: Record<'updateMany', Mock>;
  let service: MembersService;

  const targetIs = (role: string, isActive = true) => {
    members.findUnique = mockResolving({ role, user: { isActive } });
  };

  const expectNoChanges = () => {
    expect(members.updateMany).not.toHaveBeenCalled();
    expect(members.deleteMany).not.toHaveBeenCalled();
  };

  beforeEach(() => {
    members = {
      findUnique: mockResolving(null),
      findUniqueOrThrow: mockResolving({}),
      updateMany: mockResolving({ count: 1 }),
      deleteMany: mockResolving({ count: 1 }),
    };
    teamMembers = { deleteMany: mockResolving({ count: 1 }) };
    tasks = { updateManyAndReturn: mockResolving([{ id: 'task-id' }]) };
    activities = { createMany: mockResolving({ count: 1 }) };
    projects = { updateMany: mockResolving({ count: 1 }) };
    invitations = { updateMany: mockResolving({ count: 1 }) };

    const prisma = {
      workspaceMember: members,
      teamMember: teamMembers,
      task: tasks,
      taskActivity: activities,
      project: projects,
      workspaceInvitation: invitations,
      $transaction: (run: (tx: unknown) => Promise<unknown>) => run(prisma),
    };

    service = new MembersService(prisma as never);
  });

  it('protects the owner from removal and role changes', async () => {
    targetIs('OWNER');

    await expect(
      service.remove(WORKSPACE, owner.userId, admin),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.updateRole(WORKSPACE, owner.userId, 'MEMBER'),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoChanges();
  });

  it('does not let the owner leave before transferring', async () => {
    await expect(service.leave(WORKSPACE, owner)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expectNoChanges();
  });

  it('lets owners, but not admins, remove admins', async () => {
    targetIs('ADMIN');

    await expect(
      service.remove(WORKSPACE, 'other-admin', admin),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expectNoChanges();

    await service.remove(WORKSPACE, 'other-admin', owner);
    expect(members.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('cleans up everything that depends on the membership on leaving', async () => {
    await service.leave(WORKSPACE, member);

    expect(teamMembers.deleteMany).toHaveBeenCalledWith({
      where: { userId: member.userId, team: { workspaceId: WORKSPACE } },
    });
    expect(tasks.updateManyAndReturn).toHaveBeenCalledWith({
      where: {
        assigneeId: member.userId,
        status: { not: 'DONE' },
        project: { workspaceId: WORKSPACE },
      },
      data: { assigneeId: null },
      select: { id: true },
    });
    expect(activities.createMany).toHaveBeenCalledWith({
      data: [
        {
          taskId: 'task-id',
          actorId: member.userId,
          type: 'UPDATED',
          field: 'assignee',
          oldValue: member.userId,
        },
      ],
    });
    expect(projects.updateMany).toHaveBeenCalledWith({
      where: { workspaceId: WORKSPACE, leadId: member.userId },
      data: { leadId: null },
    });
    expect(invitations.updateMany).toHaveBeenCalledTimes(1);
  });

  it('cancels sent invitations on demotion but not on promotion', async () => {
    targetIs('MEMBER');
    await service.updateRole(WORKSPACE, member.userId, 'ADMIN');
    expect(invitations.updateMany).not.toHaveBeenCalled();

    targetIs('ADMIN');
    await service.updateRole(WORKSPACE, admin.userId, 'MEMBER');
    expect(invitations.updateMany).toHaveBeenCalledTimes(1);
  });

  it('stops when the membership changed in the meantime', async () => {
    members.deleteMany = mockResolving({ count: 0 });

    await expect(service.leave(WORKSPACE, member)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tasks.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('reports people who are not members', async () => {
    await expect(
      service.remove(WORKSPACE, 'stranger-id', owner),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('transferOwnership', () => {
    it('makes the previous owner an admin and promotes the new one', async () => {
      targetIs('MEMBER');

      await service.transferOwnership(WORKSPACE, owner.userId, member.userId);

      expect(members.updateMany.mock.calls.map(([args]) => args)).toEqual([
        {
          where: {
            workspaceId: WORKSPACE,
            userId: owner.userId,
            role: 'OWNER',
          },
          data: { role: 'ADMIN' },
        },
        {
          where: { workspaceId: WORKSPACE, userId: member.userId },
          data: { role: 'OWNER' },
        },
      ]);
    });

    it('rejects transfers to yourself or an inactive account', async () => {
      await expect(
        service.transferOwnership(WORKSPACE, owner.userId, owner.userId),
      ).rejects.toBeInstanceOf(ConflictException);

      targetIs('MEMBER', false);
      await expect(
        service.transferOwnership(WORKSPACE, owner.userId, member.userId),
      ).rejects.toBeInstanceOf(ConflictException);
      expectNoChanges();
    });
  });
});
