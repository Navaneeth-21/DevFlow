import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

import { PrismaService } from '../src/database/prisma/prisma.service.js';
import { TestApp, TestUser } from './support/test-app.js';
import { createWorkspaceFixture } from './support/workspace-fixture.js';

interface MemberList {
  members: { role: string; user: { id: string } }[];
}

describe('Workspace membership (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;
  let first: TestUser;
  let second: TestUser;

  const accept = async (user: TestUser, token: string) =>
    (await user.request('POST', '/invitations/accept', { token })).status;

  const rolesIn = async (workspaceId: string, reader: TestUser) => {
    const { members } = await reader.must<MemberList>(
      'GET',
      `/workspaces/${workspaceId}/members`,
    );

    return Object.fromEntries(members.map(({ role, user }) => [user.id, role]));
  };

  beforeAll(async () => {
    app = await TestApp.start();
    [owner, first, second] = await Promise.all(
      ['owner', 'first', 'second'].map((name) => app.createUser(name)),
    );
  });

  afterAll(() => app.stop());

  describe('invitations', () => {
    it('work once, and only for the invited person', async () => {
      const workspaceId = await owner.createWorkspace();
      const token = await owner.invite(workspaceId, first.email);

      expect(await accept(second, token)).toBe(403);

      const attempts = await Promise.all(
        [1, 2, 3].map(() => accept(first, token)),
      );
      expect(attempts.sort()).toEqual([200, 410, 410]);
      expect((await rolesIn(workspaceId, owner))[first.id]).toBe('MEMBER');
    });

    it('stop working when replaced, cancelled or expired', async () => {
      const workspaceId = await owner.createWorkspace();
      const replaced = await owner.invite(workspaceId, first.email);
      const expired = await owner.invite(workspaceId, first.email);
      expect(await accept(first, replaced)).toBe(410);

      await app.nest.get(PrismaService).workspaceInvitation.updateMany({
        where: { workspaceId, revokedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(await accept(first, expired)).toBe(410);

      const cancelled = await owner.invite(workspaceId, second.email);
      const { invitations } = await owner.must<{
        invitations: { id: string; email: string }[];
      }>('GET', `/workspaces/${workspaceId}/invitations`);
      const id = invitations.find(({ email }) => email === second.email)?.id;
      await owner.must(
        'DELETE',
        `/workspaces/${workspaceId}/invitations/${id}`,
      );
      expect(await accept(second, cancelled)).toBe(410);
    });

    it('are cancelled when the admin who sent them is demoted', async () => {
      const workspaceId = await owner.createWorkspace();
      await owner.addMember(workspaceId, first, 'ADMIN');
      const token = await first.invite(workspaceId, second.email);

      await owner.must(
        'PATCH',
        `/workspaces/${workspaceId}/members/${first.id}`,
        { role: 'MEMBER' },
      );

      expect(await accept(second, token)).toBe(410);
    });
  });

  it('ends access and clears open work when someone is removed', async () => {
    const ids = await createWorkspaceFixture(owner, first);
    const base = `/workspaces/${ids.workspaceId}`;
    const tasks = `${base}/projects/${ids.projectId}/tasks`;
    const finished = await owner.must<{ task: { id: string } }>('POST', tasks, {
      title: 'Finished',
      status: 'DONE',
      assigneeId: first.id,
    });

    await owner.must('DELETE', `${base}/members/${first.id}`);

    const assigneeOf = async (taskId: string) =>
      (
        await owner.must<{ task: { assignee: { id: string } | null } }>(
          'GET',
          `${tasks}/${taskId}`,
        )
      ).task.assignee?.id;

    expect((await first.request('GET', base)).status).toBe(404);
    expect(
      (await first.request('GET', `/tasks/${ids.taskId}/comments`)).status,
    ).toBe(403);
    expect(await assigneeOf(ids.taskId)).toBeUndefined();
    expect(await assigneeOf(finished.task.id)).toBe(first.id);

    const { members } = await owner.must<MemberList>(
      'GET',
      `${base}/teams/${ids.teamId}/members`,
    );
    expect(members).toEqual([]);
  });

  it('always keeps exactly one owner', async () => {
    const workspaceId = await owner.createWorkspace();
    const base = `/workspaces/${workspaceId}`;
    await owner.addMember(workspaceId, first);
    await owner.addMember(workspaceId, second);

    expect((await owner.request('POST', `${base}/leave`)).status).toBe(409);

    const transfers = await Promise.all(
      [first, second].map((person) =>
        owner.request('POST', `${base}/transfer-ownership`, {
          userId: person.id,
        }),
      ),
    );
    expect(transfers.filter(({ status }) => status === 200)).toHaveLength(1);

    const roles = await rolesIn(workspaceId, owner);
    expect(roles[owner.id]).toBe('ADMIN');
    expect(Object.values(roles).sort()).toEqual(['ADMIN', 'MEMBER', 'OWNER']);

    expect((await owner.request('POST', `${base}/leave`)).status).toBe(200);
  });
});
