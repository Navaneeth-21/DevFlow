import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { TestApp, TestUser } from './support/test-app.js';

interface Value {
  value: string;
  name: string | null;
}

interface Activity {
  type: string;
  field: string | null;
  from: Value | null;
  to: Value | null;
  dueDateReason: string | null;
  note: string | null;
  actor: { id: string };
}

interface History {
  activities: Activity[];
  pagination: { total: number; totalPages: number };
}

describe('Task activity (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;
  let member: TestUser;
  let workspace: string;
  let tasks: string;

  const create = async (body: object = {}) =>
    (
      await owner.must<{ task: { id: string } }>('POST', tasks, {
        title: 'Login page',
        ...body,
      })
    ).task.id;

  const update = (id: string, body: object, person = owner) =>
    person.request<{ message: string }>('PATCH', `${tasks}/${id}`, body);

  const history = (id: string, query = '') =>
    owner.must<History>('GET', `${tasks}/${id}/activity${query}`);

  /** Updates only, so each test can ignore how the task was created. */
  const updates = async (id: string) =>
    (await history(id)).activities.filter(({ type }) => type === 'UPDATED');

  const readDueDate = async (id: string) =>
    (
      await owner.must<{ task: { dueDate: string | null } }>(
        'GET',
        `${tasks}/${id}`,
      )
    ).task.dueDate?.slice(0, 10) ?? null;

  beforeAll(async () => {
    app = await TestApp.start();
    [owner, member] = await Promise.all([
      app.createUser('owner'),
      app.createUser('member'),
    ]);
  });

  beforeEach(async () => {
    const workspaceId = await owner.createWorkspace();
    await owner.addMember(workspaceId, member);
    workspace = `/workspaces/${workspaceId}`;
    const { project } = await owner.must<{ project: { id: string } }>(
      'POST',
      `${workspace}/projects`,
      { name: 'App' },
    );
    tasks = `${workspace}/projects/${project.id}/tasks`;
  });

  afterAll(() => app.stop());

  describe('history', () => {
    it('starts with who created the task', async () => {
      const { activities } = await history(await create());

      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        type: 'CREATED',
        field: null,
        from: null,
        to: null,
        actor: { id: owner.id },
      });
    });

    it('records each changed field, and who changed it', async () => {
      const id = await create({ estimatedHours: '2.5' });

      await update(
        id,
        {
          title: 'Sign-in page',
          description: 'With a password',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          estimatedHours: '4',
          progress: 20,
          assigneeId: member.id,
        },
        member,
      );

      const recorded = await updates(id);
      const byField = Object.fromEntries(
        recorded.map(
          ({ field, from, to }) =>
            [String(field), [from?.value ?? null, to?.value ?? null]] as const,
        ),
      );
      expect(byField).toEqual({
        title: ['Login page', 'Sign-in page'],
        description: [null, null],
        status: ['TODO', 'IN_PROGRESS'],
        priority: ['MEDIUM', 'HIGH'],
        estimatedHours: ['2.5', '4'],
        progress: ['0', '20'],
        assignee: [null, member.id],
      });
      expect(recorded.every(({ actor }) => actor.id === member.id)).toBe(true);
      expect(recorded.find(({ field }) => field === 'assignee')?.to?.name).toBe(
        'member Tester',
      );
    });

    it('ignores values that stay the same', async () => {
      const id = await create({ estimatedHours: '2.5', dueDate: '2027-03-01' });

      const { status } = await update(id, {
        title: ' Login page ',
        status: 'TODO',
        estimatedHours: '2.50',
        dueDate: '2027-03-01T00:00:00.000Z',
      });

      expect(status).toBe(200);
      expect(await updates(id)).toEqual([]);
    });

    it('records added and removed dependencies by title', async () => {
      const [first, second] = [
        await create({ title: 'First' }),
        await create({ title: 'Second' }),
      ];
      const dependencies = `${tasks}/${second}/dependencies`;

      await owner.must('POST', dependencies, { predecessorId: first });
      await owner.must('DELETE', `${dependencies}/${first}`);

      const { activities } = await history(second);
      const task = { value: first, name: 'First' };
      expect(
        activities.map(({ type, from, to }) => ({ type, from, to })),
      ).toEqual([
        { type: 'DEPENDENCY_REMOVED', from: task, to: null },
        { type: 'DEPENDENCY_ADDED', from: null, to: task },
        { type: 'CREATED', from: null, to: null },
      ]);
    });

    it('records tasks unassigned because someone was removed', async () => {
      const id = await create({ assigneeId: member.id });
      const finished = await create({ assigneeId: member.id, status: 'DONE' });

      await owner.must('DELETE', `${workspace}/members/${member.id}`);

      expect(await updates(id)).toMatchObject([
        {
          field: 'assignee',
          from: { value: member.id },
          to: null,
          actor: { id: owner.id },
        },
      ]);
      expect(await updates(finished)).toEqual([]);
    });

    it('shows a true chain of values when people edit at once', async () => {
      const id = await create();

      await Promise.all(
        [10, 20, 30, 40, 50].map((progress) => update(id, { progress })),
      );

      const chain = (await updates(id)).reverse();
      expect(chain).toHaveLength(5);
      const starts = chain.map(({ from }) => from?.value).sort();
      const ends = chain.map(({ to }) => to?.value);
      const final = await owner.must<{ task: { progress: number } }>(
        'GET',
        `${tasks}/${id}`,
      );
      // Every value is replaced exactly once, except the final one.
      expect(starts).toEqual(
        ['0', ...ends.filter((v) => v !== String(final.task.progress))].sort(),
      );
    });

    it('is paginated, newest first', async () => {
      const id = await create();
      await update(id, { progress: 10 });
      await update(id, { progress: 20 });

      const { activities, pagination } = await history(id, '?limit=1');

      expect(activities.map(({ to }) => to?.value)).toEqual(['20']);
      expect(pagination).toMatchObject({ total: 3, totalPages: 3 });
      expect(
        (await owner.request('GET', `${tasks}/${id}/activity?limit=101`))
          .status,
      ).toBe(400);
    });
  });

  describe('due dates', () => {
    it('can be set the first time without a reason', async () => {
      const id = await create();

      expect((await update(id, { dueDate: '2027-03-01' })).status).toBe(200);
      expect(await updates(id)).toMatchObject([
        {
          field: 'dueDate',
          from: null,
          to: { value: '2027-03-01' },
          dueDateReason: null,
        },
      ]);
    });

    it.each([
      ['moved later', '2027-04-01'],
      ['moved earlier', '2027-02-01'],
      ['removed', null],
    ])('need a reason to be %s', async (_case, dueDate) => {
      const id = await create({ dueDate: '2027-03-01' });

      const refused = await update(id, { dueDate, title: 'Not saved' });
      expect(refused.status).toBe(400);
      expect(refused.body.message).toContain('dueDateReason');
      expect(await readDueDate(id)).toBe('2027-03-01');
      expect(await updates(id)).toEqual([]);

      const moved = await update(id, {
        dueDate,
        dueDateReason: 'SCOPE_GREW',
        dueDateNote: ' Added single sign-on ',
      });
      expect(moved.status).toBe(200);
      expect(await readDueDate(id)).toBe(dueDate);
      expect(await updates(id)).toMatchObject([
        {
          field: 'dueDate',
          from: { value: '2027-03-01' },
          to: dueDate && { value: dueDate },
          dueDateReason: 'SCOPE_GREW',
          note: 'Added single sign-on',
        },
      ]);
    });

    it('need a note when the reason is OTHER', async () => {
      const id = await create({ dueDate: '2027-03-01' });
      const move = { dueDate: '2027-04-01', dueDateReason: 'OTHER' };

      expect((await update(id, { ...move, dueDateNote: ' ' })).status).toBe(
        400,
      );
      expect(
        (await update(id, { ...move, dueDateNote: 'Event moved' })).status,
      ).toBe(200);
    });

    it('keep the reason off other fields changed in the same request', async () => {
      const id = await create({ dueDate: '2027-03-01' });

      await update(id, {
        dueDate: '2027-04-01',
        progress: 10,
        dueDateReason: 'BLOCKED',
      });

      const reasons = Object.fromEntries(
        (await updates(id)).map(
          ({ field, dueDateReason }) => [String(field), dueDateReason] as const,
        ),
      );
      expect(reasons).toEqual({ dueDate: 'BLOCKED', progress: null });
    });
  });

  it.each([
    ['empty title', { title: null }],
    ['empty status', { status: null }],
    ['unknown reason', { dueDateReason: 'BORED' }],
    ['impossible date', { dueDate: '2027-02-30' }],
    ['week instead of a date', { dueDate: '2027-W05' }],
  ])('refuses invalid updates: %s', async (_case, body) => {
    expect((await update(await create(), body)).status).toBe(400);
  });
});
