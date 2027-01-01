import { randomUUID } from 'crypto';
import type { AddressInfo } from 'net';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface ApiResponse<T> {
  status: number;
  body: T;
}

const PASSWORD = 'password-123';

/** A short value that keeps names and emails unique between tests. */
export const unique = () => randomUUID().slice(0, 8);

/** The real application, started on a free port with the test database. */
export class TestApp {
  private constructor(
    readonly nest: INestApplication,
    private readonly baseUrl: string,
  ) {}

  static async start(): Promise<TestApp> {
    const database = new URL(process.env.DATABASE_URL!).pathname;

    if (!database.endsWith('_test')) {
      throw new Error('End-to-end tests must use the test database');
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const nest = moduleRef.createNestApplication();
    configureApp(nest);
    await nest.listen(0, '127.0.0.1');

    const server = nest.getHttpServer() as { address(): AddressInfo };

    return new TestApp(
      nest,
      `http://127.0.0.1:${server.address().port}/api/v1`,
    );
  }

  stop() {
    return this.nest.close();
  }

  async request<T = unknown>(
    method: Method,
    path: string,
    body?: object,
    accessToken?: string,
  ): Promise<ApiResponse<T>> {
    const response = await fetch(this.baseUrl + path, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();

    return {
      status: response.status,
      body: (text ? JSON.parse(text) : undefined) as T,
    };
  }

  /** Registers a new person and signs them in. */
  async createUser(name: string): Promise<TestUser> {
    const email = `${name}-${unique()}@example.com`;
    await this.request('POST', '/auth/register', {
      firstName: name,
      lastName: 'Tester',
      email,
      password: PASSWORD,
    });

    const { body } = await this.request<{
      user: { id: string };
      accessToken: string;
    }>('POST', '/auth/login', { email, password: PASSWORD });

    return new TestUser(this, body.user.id, email, body.accessToken);
  }
}

export class TestUser {
  constructor(
    private readonly app: TestApp,
    readonly id: string,
    readonly email: string,
    private readonly accessToken: string,
  ) {}

  request<T = unknown>(method: Method, path: string, body?: object) {
    return this.app.request<T>(method, path, body, this.accessToken);
  }

  /** Sends a request that must succeed, and returns its body. */
  async must<T = unknown>(method: Method, path: string, body?: object) {
    const response = await this.request<T>(method, path, body);

    if (response.status >= 300) {
      throw new Error(
        `${method} ${path}: ${response.status} ${JSON.stringify(response.body)}`,
      );
    }

    return response.body;
  }

  async createWorkspace(): Promise<string> {
    const { workspace } = await this.must<{ workspace: { id: string } }>(
      'POST',
      '/workspaces',
      { name: `Workspace ${unique()}` },
    );

    return workspace.id;
  }

  /** Creates an invitation and returns the token from its link. */
  async invite(
    workspaceId: string,
    email: string,
    role: 'ADMIN' | 'MEMBER' = 'MEMBER',
  ): Promise<string> {
    const { inviteUrl } = await this.must<{ inviteUrl: string }>(
      'POST',
      `/workspaces/${workspaceId}/invitations`,
      { email, role },
    );

    return inviteUrl.split('#token=')[1];
  }

  /** Invites another person and accepts on their behalf. */
  async addMember(
    workspaceId: string,
    person: TestUser,
    role: 'ADMIN' | 'MEMBER' = 'MEMBER',
  ): Promise<void> {
    const token = await this.invite(workspaceId, person.email, role);
    await person.must('POST', '/invitations/accept', { token });
  }
}
