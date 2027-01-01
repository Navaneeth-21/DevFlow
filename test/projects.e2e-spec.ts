import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { TestApp, TestUser } from './support/test-app.js';

interface Project {
  id: string;
  name: string;
  lead: { id: string } | null;
  teams: { id: string; name: string }[];
  _count: { tasks: number };
}

describe('Projects (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;
  let member: TestUser;
  let base: string;

  const create = async (body: object = {}) =>
    (
      await owner.must<{ project: Project }>('POST', `${base}/projects`, {
        name: 'App',
        ...body,
      })
    ).project;

  const read = async (id: string) =>
    (await owner.must<{ project: Project }>('GET', `${base}/projects/${id}`))
      .project;

  const list = async (query = '') =>
    (
      await owner.must<{ projects: Project[] }>(
        'GET',
        `${base}/projects${query}`,
      )
    ).projects;

  const update = (id: string, body: object) =>
    owner.request<{ project: Project }>(
      'PATCH',
      `${base}/projects/${id}`,
      body,
    );

  const createTeam = async (name: string) =>
    (
      await owner.must<{ team: { id: string } }>('POST', `${base}/teams`, {
        name,
      })
    ).team.id;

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
    base = `/workspaces/${workspaceId}`;
  });

  afterAll(() => app.stop());

  describe('lead', () => {
    it('is the creator unless someone else is chosen', async () => {
      expect((await create()).lead?.id).toBe(owner.id);

      const chosen = await create({ name: 'Web', leadId: member.id });
      expect(chosen.lead?.id).toBe(member.id);
    });

    it('can be changed but not cleared', async () => {
      const { id } = await create();

      const changed = await update(id, { leadId: member.id });
      expect(changed.body.project.lead?.id).toBe(member.id);

      expect((await update(id, { leadId: null })).status).toBe(400);
      expect((await read(id)).lead?.id).toBe(member.id);
    });

    it('becomes empty when the lead leaves the workspace', async () => {
      const led = await create({ leadId: member.id });
      const other = await create({ name: 'Web' });

      await member.must('POST', `${base}/leave`);

      expect((await read(led.id)).lead).toBeNull();
      expect((await read(other.id)).lead?.id).toBe(owner.id);
    });
  });

  describe('teams', () => {
    it('can be linked, replaced, kept and removed', async () => {
      const [backend, design] = [
        await createTeam('Backend'),
        await createTeam('Design'),
      ];
      const project = await create({ teamIds: [design, backend] });
      const teamIds = async () =>
        (await read(project.id)).teams.map(({ id }) => id);
      expect(await teamIds()).toEqual([backend, design]);

      await update(project.id, { description: 'Teams are not mentioned' });
      expect(await teamIds()).toEqual([backend, design]);

      await update(project.id, { teamIds: [design] });
      expect(await teamIds()).toEqual([design]);

      await update(project.id, { teamIds: [] });
      expect(await teamIds()).toEqual([]);
    });

    it('are unlinked when the team is deleted', async () => {
      const team = await createTeam('Backend');
      const project = await create({ teamIds: [team] });

      await owner.must('DELETE', `${base}/teams/${team}`);

      expect((await read(project.id)).teams).toEqual([]);
    });

    it.each([
      ['not a list', 'text'],
      ['empty value', null],
      ['not an ID', ['text']],
    ])('are refused when invalid: %s', async (_case, teamIds) => {
      const { status } = await owner.request('POST', `${base}/projects`, {
        name: 'App',
        teamIds,
      });

      expect(status).toBe(400);
    });

    it('with the same name requested at once are created once', async () => {
      const results = await Promise.all(
        [1, 2, 3, 4].map(() =>
          owner.request('POST', `${base}/teams`, { name: 'Backend' }),
        ),
      );

      expect(results.map(({ status }) => status).sort()).toEqual([
        201, 409, 409, 409,
      ]);
    });
  });

  it('refuses dates that do not exist', async () => {
    const { id } = await create();

    expect((await update(id, { endDate: '2027-02-30' })).status).toBe(400);
    expect((await update(id, { endDate: '2027-02-28' })).status).toBe(200);
  });

  describe('list', () => {
    it('filters by team and by lead', async () => {
      const team = await createTeam('Backend');
      await create({ name: 'One', teamIds: [team] });
      await create({ name: 'Two', teamIds: [team], leadId: member.id });
      await create({ name: 'Three', leadId: member.id });

      const names = async (query: string) =>
        (await list(query)).map(({ name }) => name).sort();

      expect(await names('')).toEqual(['One', 'Three', 'Two']);
      expect(await names(`?teamId=${team}`)).toEqual(['One', 'Two']);
      expect(await names(`?leadId=${member.id}`)).toEqual(['Three', 'Two']);
      expect(await names(`?teamId=${team}&leadId=${member.id}`)).toEqual([
        'Two',
      ]);
    });

    it('does not count deleted tasks', async () => {
      const { id } = await create();
      const tasks = `${base}/projects/${id}/tasks`;
      await owner.must('POST', tasks, { title: 'Kept' });
      const { task } = await owner.must<{ task: { id: string } }>(
        'POST',
        tasks,
        { title: 'Deleted' },
      );
      await owner.must('DELETE', `${tasks}/${task.id}`);

      expect((await read(id))._count.tasks).toBe(1);
      expect((await list())[0]._count.tasks).toBe(1);
    });
  });
});
