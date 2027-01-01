import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { Method, TestApp, TestUser, unique } from './support/test-app.js';
import {
  createWorkspaceFixture,
  WorkspaceFixture,
} from './support/workspace-fixture.js';

interface Route {
  method: Method;
  path: string;
}

const PUBLIC_ROUTES = [
  'GET /health',
  'POST /auth/register',
  'POST /auth/login',
  'POST /auth/refresh',
  'POST /auth/logout',
  'POST /invitations/preview',
];

/**
 * Routes are read from the API description, so new ones are checked without
 * editing this file. A new route that needs a body must be added to
 * validBody(), otherwise it answers 400 and the test fails.
 */
describe('Workspace access (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;
  let outsider: TestUser;
  let fixture: WorkspaceFixture;
  let routes: Route[];

  const name = ({ method, path }: Route) => `${method} ${path}`;

  const fill = (path: string, ids: WorkspaceFixture) =>
    path.replace(/\{(\w+)\}/g, (_match, key: keyof WorkspaceFixture) => {
      if (!ids[key]) throw new Error(`Add "${key}" to the workspace fixture`);
      return ids[key];
    });

  const validBody = (route: Route): object | undefined => {
    if (route.method === 'GET' || route.method === 'DELETE') return undefined;

    const workspace = '/workspaces/{workspaceId}';
    const bodies: Record<string, object> = {
      [`POST ${workspace}/invitations`]: {
        email: `someone-${unique()}@example.com`,
      },
      [`PATCH ${workspace}/members/{userId}`]: { role: 'ADMIN' },
      [`POST ${workspace}/transfer-ownership`]: { userId: fixture.userId },
      [`POST ${workspace}/teams`]: { name: 'Intruders' },
      [`POST ${workspace}/teams/{teamId}/members`]: { userId: outsider.id },
      [`PATCH ${workspace}/teams/{teamId}/members/{userId}`]: { role: 'LEAD' },
      [`POST ${workspace}/projects`]: { name: 'Intruders' },
      [`POST ${workspace}/projects/{projectId}/tasks`]: { title: 'Intruders' },
      [`POST ${workspace}/projects/{projectId}/tasks/{taskId}/dependencies`]: {
        predecessorId: fixture.predecessorId,
      },
      [`POST ${workspace}/decisions`]: { title: 'No', description: 'No' },
      [`POST ${workspace}/knowledge`]: { title: 'No', content: 'No' },
      'POST /tasks/{taskId}/comments': { content: 'No' },
      'PATCH /tasks/{taskId}/comments/{commentId}': { content: 'No' },
    };

    return bodies[name(route)] ?? {};
  };

  /** Everything the owner can read, used to prove nothing was changed. */
  const readEverything = async () => {
    const result: Record<string, unknown> = {};

    for (const route of routes.filter(
      ({ method, path }) =>
        method === 'GET' &&
        /\{(workspaceId|taskId)\}/.test(path) &&
        !/dashboard|analytics/.test(path),
    )) {
      result[route.path] = await owner.must('GET', fill(route.path, fixture));
    }

    return result;
  };

  const isRefused = ({ status, body }: { status: number; body: unknown }) =>
    (status === 403 || status === 404) &&
    !/^Cannot /.test((body as { message: string }).message);

  beforeAll(async () => {
    app = await TestApp.start();
    const [first, member, other] = await Promise.all([
      app.createUser('owner'),
      app.createUser('member'),
      app.createUser('outsider'),
    ]);
    owner = first;
    outsider = other;
    fixture = await createWorkspaceFixture(owner, member);

    const document = SwaggerModule.createDocument(
      app.nest,
      new DocumentBuilder().build(),
    );
    routes = Object.entries(document.paths).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => ({
        method: method.toUpperCase() as Method,
        path: path.replace('/api/v1', ''),
      })),
    );
  });

  afterAll(() => app.stop());

  it('finds the routes to check', () => {
    expect(routes.length).toBeGreaterThan(50);
  });

  it('requires sign-in on every route that is not public', async () => {
    const open: string[] = [];

    for (const route of routes.filter(
      (item) => !PUBLIC_ROUTES.includes(name(item)),
    )) {
      const { status } = await app.request(
        route.method,
        fill(route.path, fixture),
        validBody(route),
      );
      if (status !== 401) open.push(`${name(route)}: ${status}`);
    }

    expect(open).toEqual([]);
  });

  it('refuses people who are not in the workspace', async () => {
    const before = await readEverything();
    const allowed: string[] = [];

    for (const route of routes.filter(({ path }) =>
      /\{(workspaceId|taskId)\}/.test(path),
    )) {
      const response = await outsider.request(
        route.method,
        fill(route.path, fixture),
        validBody(route),
      );
      if (!isRefused(response))
        allowed.push(`${name(route)}: ${response.status}`);
    }

    expect(allowed).toEqual([]);
    expect(await readEverything()).toEqual(before);
  });

  it('refuses IDs from another workspace, even to an owner', async () => {
    const before = await readEverything();
    const ids = { ...fixture, workspaceId: await outsider.createWorkspace() };
    const allowed: string[] = [];

    for (const route of routes.filter(({ path }) =>
      /\{workspaceId\}.*\{/.test(path),
    )) {
      const response = await outsider.request(
        route.method,
        fill(route.path, ids),
        validBody(route),
      );
      if (!isRefused(response))
        allowed.push(`${name(route)}: ${response.status}`);
    }

    expect(allowed).toEqual([]);
    expect(await readEverything()).toEqual(before);
  });

  it('refuses people, tasks and teams from another workspace in a body', async () => {
    const base = `/workspaces/${fixture.workspaceId}`;
    const tasks = `${base}/projects/${fixture.projectId}/tasks`;
    const foreign = await createWorkspaceFixture(
      outsider,
      await app.createUser('foreign'),
    );

    const attempts: [Method, string, object, number][] = [
      ['POST', tasks, { title: 'Task', assigneeId: outsider.id }, 403],
      ['PATCH', `${tasks}/${fixture.taskId}`, { assigneeId: outsider.id }, 403],
      [
        'POST',
        `${tasks}/${fixture.taskId}/dependencies`,
        { predecessorId: foreign.taskId },
        404,
      ],
      [
        'POST',
        `${base}/teams/${fixture.teamId}/members`,
        { userId: outsider.id },
        403,
      ],
      ['POST', `${base}/transfer-ownership`, { userId: outsider.id }, 404],
      ['POST', `${base}/projects`, { name: 'New', leadId: outsider.id }, 403],
      [
        'POST',
        `${base}/projects`,
        { name: 'New', teamIds: [fixture.teamId, foreign.teamId] },
        404,
      ],
      [
        'PATCH',
        `${base}/projects/${fixture.projectId}`,
        { leadId: outsider.id },
        403,
      ],
      [
        'PATCH',
        `${base}/projects/${fixture.projectId}`,
        { teamIds: [foreign.teamId] },
        404,
      ],
    ];

    for (const [method, path, body, expected] of attempts) {
      const { status } = await owner.request(method, path, body);
      expect(`${method} ${path} ${status}`).toBe(
        `${method} ${path} ${expected}`,
      );
    }
  });
});
