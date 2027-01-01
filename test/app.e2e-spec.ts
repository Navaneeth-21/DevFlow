import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

import { TestApp } from './support/test-app.js';

describe('Health (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await TestApp.start();
  });

  afterAll(() => app.stop());

  it('reports a working API and database', async () => {
    await expect(app.request('GET', '/health')).resolves.toEqual({
      status: 200,
      body: { status: 'ok', database: 'connected' },
    });
  });
});
