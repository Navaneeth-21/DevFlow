import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

import { TestApp, TestUser, unique } from './support/test-app.js';

describe('Names of deleted records (e2e)', () => {
  let app: TestApp;
  let owner: TestUser;

  beforeAll(async () => {
    app = await TestApp.start();
    owner = await app.createUser('owner');
  });

  afterAll(() => app.stop());

  describe('workspace slugs', () => {
    const create = (slug: string) =>
      owner.request<{ workspace: { id: string } }>('POST', '/workspaces', {
        name: 'Acme',
        slug,
      });

    it('can be used again after the workspace is deleted', async () => {
      const slug = `acme-${unique()}`;

      // Twice, so there is more than one deleted workspace with the slug.
      for (let round = 0; round < 2; round++) {
        const { status, body } = await create(slug);
        expect(status).toBe(201);
        await owner.must('DELETE', `/workspaces/${body.workspace.id}`);
      }

      expect((await create(slug)).status).toBe(201);
      expect((await create(slug)).status).toBe(409);
    });

    it('can be taken over by renaming another workspace', async () => {
      const [free, used] = [`free-${unique()}`, `used-${unique()}`];
      const deleted = (await create(free)).body.workspace.id;
      await owner.must('DELETE', `/workspaces/${deleted}`);
      await create(used);
      const path = `/workspaces/${await owner.createWorkspace()}`;

      expect((await owner.request('PATCH', path, { slug: free })).status).toBe(
        200,
      );
      expect((await owner.request('PATCH', path, { slug: used })).status).toBe(
        409,
      );
    });

    it('go to one workspace when requested at the same moment', async () => {
      const slug = `race-${unique()}`;
      const results = await Promise.all([1, 2, 3, 4].map(() => create(slug)));

      expect(results.map(({ status }) => status).sort()).toEqual([
        201, 409, 409, 409,
      ]);
    });
  });

  describe('project names', () => {
    it('can be used again after the project is deleted', async () => {
      const path = `/workspaces/${await owner.createWorkspace()}/projects`;
      const create = () =>
        owner.request<{ project: { id: string } }>('POST', path, {
          name: 'App',
        });

      for (let round = 0; round < 2; round++) {
        const { status, body } = await create();
        expect(status).toBe(201);
        await owner.must('DELETE', `${path}/${body.project.id}`);
      }

      expect((await create()).status).toBe(201);
      expect((await create()).status).toBe(409);
    });

    it('go to one project when requested at the same moment', async () => {
      const path = `/workspaces/${await owner.createWorkspace()}/projects`;
      const results = await Promise.all(
        [1, 2, 3, 4].map(() => owner.request('POST', path, { name: 'App' })),
      );

      expect(results.map(({ status }) => status).sort()).toEqual([
        201, 409, 409, 409,
      ]);
    });
  });
});
