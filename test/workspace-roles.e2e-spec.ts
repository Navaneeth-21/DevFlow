import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

import { Method, TestApp, TestUser, unique } from './support/test-app.js';
import {
  createWorkspaceFixture,
  WorkspaceFixture,
} from './support/workspace-fixture.js';

type Attempt = [Method, string, object?];

describe('Workspace roles (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let other: TestUser;
  let ids: WorkspaceFixture;
  let base: string;

  const statuses = async (user: TestUser, attempts: Attempt[]) => {
    const result: Record<string, number> = {};

    for (const [method, path, body] of attempts) {
      const response = await user.request(method, path, body);
      result[`${method} ${path.replace(base, '')}`] = response.status;
    }

    return result;
  };

  const expectAll = (result: Record<string, number>, expected: number) =>
    expect(result).toEqual(
      Object.fromEntries(Object.keys(result).map((key) => [key, expected])),
    );

  /** Actions reserved for the owner. */
  const ownerOnly = (): Attempt[] => [
    ['DELETE', base],
    ['PATCH', `${base}/members/${other.id}`, { role: 'ADMIN' }],
    ['POST', `${base}/transfer-ownership`, { userId: other.id }],
    ['DELETE', `${base}/teams/${ids.teamId}`],
    ['DELETE', `${base}/projects/${ids.projectId}`],
  ];

  /** Actions for owners and admins. */
  const managerOnly = (): Attempt[] => [
    ['PATCH', base, { description: 'Changed' }],
    ['POST', `${base}/invitations`, { email: `x-${unique()}@example.com` }],
    ['GET', `${base}/invitations`],
    ['DELETE', `${base}/invitations/${ids.invitationId}`],
    ['POST', `${base}/teams`, { name: `Team ${unique()}` }],
    ['PATCH', `${base}/teams/${ids.teamId}`, { description: 'Changed' }],
    ['POST', `${base}/teams/${ids.teamId}/members`, { userId: other.id }],
    [
      'PATCH',
      `${base}/teams/${ids.teamId}/members/${other.id}`,
      { role: 'LEAD' },
    ],
    ['DELETE', `${base}/teams/${ids.teamId}/members/${other.id}`],
    ['POST', `${base}/projects`, { name: `Project ${unique()}` }],
    ['PATCH', `${base}/projects/${ids.projectId}`, { description: 'Changed' }],
    ['POST', `${base}/projects/${ids.projectId}/archive`],
    ['POST', `${base}/projects/${ids.projectId}/restore`],
    ['DELETE', `${base}/members/${other.id}`],
  ];

  beforeAll(async () => {
    app = await TestApp.start();
    const [a, b, c, d] = await Promise.all(
      ['owner', 'admin', 'member', 'other'].map((name) => app.createUser(name)),
    );
    [owner, admin, member, other] = [a, b, c, d];
    ids = await createWorkspaceFixture(owner, member);
    base = `/workspaces/${ids.workspaceId}`;
    await owner.addMember(ids.workspaceId, admin, 'ADMIN');
    await owner.addMember(ids.workspaceId, other);
  });

  afterAll(() => app.stop());

  it('stops members from managing the workspace', async () => {
    expectAll(await statuses(member, [...ownerOnly(), ...managerOnly()]), 403);
  });

  it('stops admins from taking owner actions', async () => {
    expectAll(await statuses(admin, ownerOnly()), 403);
    expectAll(
      await statuses(admin, [
        [
          'POST',
          `${base}/invitations`,
          { email: `x-${unique()}@example.com`, role: 'ADMIN' },
        ],
        ['DELETE', `${base}/members/${owner.id}`],
      ]),
      403,
    );
  });

  it('lets members do everyday work', async () => {
    const result = await statuses(member, [
      ['GET', base],
      ['GET', `${base}/members`],
      ['GET', `${base}/dashboard`],
      ['GET', `${base}/analytics`],
      ['POST', `${base}/projects/${ids.projectId}/tasks`, { title: 'Mine' }],
      ['POST', `/tasks/${ids.taskId}/comments`, { content: 'Hi' }],
      ['POST', `${base}/decisions`, { title: 'Use it', description: 'Why' }],
      ['POST', `${base}/knowledge`, { title: 'Notes', content: 'Text' }],
    ]);

    expect(Object.values(result).every((status) => status < 300)).toBe(true);
  });

  it('protects comments, decisions and articles by author', async () => {
    const comment = `/tasks/${ids.taskId}/comments/${ids.commentId}`;

    expectAll(
      await statuses(member, [
        ['PATCH', comment, { content: 'Edited' }],
        ['DELETE', comment],
        ['PATCH', `${base}/decisions/${ids.decisionId}`, { title: 'Edited' }],
        ['DELETE', `${base}/decisions/${ids.decisionId}`],
        ['DELETE', `${base}/knowledge/${ids.articleId}`],
      ]),
      403,
    );

    // Admins may delete a comment, but not rewrite someone's words.
    expect(
      (await admin.request('PATCH', comment, { content: 'Edited' })).status,
    ).toBe(403);
    expect((await admin.request('DELETE', comment)).status).toBe(200);
  });

  it('lets admins manage the workspace', async () => {
    const result = await statuses(admin, managerOnly());

    expect(
      Object.entries(result).filter(([, status]) => status >= 300),
    ).toEqual([]);
  });
});
