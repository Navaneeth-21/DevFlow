import { execFileSync } from 'node:child_process';

import dotenv from 'dotenv';
import pg from 'pg';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * Uses TEST_DATABASE_URL, or a "devflow_test" database next to the local
 * development one. Everything in this database is deleted before each run, so
 * its name must end in "_test".
 */
function getTestDatabaseUrl() {
  const url = new URL(
    process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL,
  );

  if (!process.env.TEST_DATABASE_URL) {
    if (!LOCAL_HOSTS.includes(url.hostname)) {
      throw new Error('Set TEST_DATABASE_URL to run end-to-end tests');
    }

    url.pathname = '/devflow_test';
  }

  if (!/^\/[a-z0-9_]+_test$/.test(url.pathname)) {
    throw new Error('The test database name must end in "_test"');
  }

  return url;
}

async function createDatabaseIfMissing(url) {
  const name = url.pathname.slice(1);
  const serverUrl = new URL(url);
  serverUrl.pathname = '/postgres';

  const client = new pg.Client({ connectionString: serverUrl.toString() });
  await client.connect();

  try {
    const existing = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );

    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }
}

async function deleteAllRows(url) {
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();

  try {
    const { rows } = await client.query(
      `SELECT format('%I.%I', schemaname, tablename) AS name
       FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );

    await client.query(
      `TRUNCATE ${rows.map((row) => row.name).join(', ')} CASCADE`,
    );
  } finally {
    await client.end();
  }
}

export default async function globalSetup() {
  dotenv.config({ quiet: true });

  const url = getTestDatabaseUrl();

  // Fixed settings, so results do not depend on the local .env file.
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    API_PREFIX: 'api',
    API_VERSION: '1',
    FRONTEND_URL: 'http://localhost:5173',
    JWT_ACCESS_SECRET: 'access-secret-for-tests-only-0123456789',
    JWT_ACCESS_EXPIRES_IN: '15m',
    JWT_REFRESH_SECRET: 'refresh-secret-for-tests-only-0123456789',
    JWT_REFRESH_EXPIRES_IN: '7d',
    JWT_REFRESH_COOKIE_NAME: 'devflow_refresh_token',
  });

  await createDatabaseIfMissing(url);
  execFileSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    { stdio: 'pipe' },
  );
  await deleteAllRows(url);
}
