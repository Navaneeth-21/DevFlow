import { INestApplication, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '../../../database/prisma/prisma.service.js';
import { AuthService } from '../services/auth.service.js';
import { JwtStrategy } from '../strategies/jwt.strategy.js';
import { AuthController } from './auth.controller.js';

interface StoredToken {
  id: string;
  userId: string;
  jti: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  isActive: boolean;
}

const settings: Record<string, string> = {
  NODE_ENV: 'test',
  API_PREFIX: 'api',
  API_VERSION: '1',
  JWT_ACCESS_SECRET: 'access-secret-for-tests-only-0123456789',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'refresh-secret-for-tests-only-0123456789',
  JWT_REFRESH_EXPIRES_IN: '7d',
  JWT_REFRESH_COOKIE_NAME: 'devflow_refresh_token',
};

const credentials = { email: 'user@example.com', password: 'password-123' };

function createPrismaFake(user: StoredUser, tokens: StoredToken[]) {
  const prisma = {
    user: {
      findUnique: () => Promise.resolve({ ...user }),
      updateMany: ({
        where,
        data,
      }: {
        where: { passwordHash: string };
        data: { passwordHash: string };
      }) => {
        const matches = user.passwordHash === where.passwordHash;
        if (matches) Object.assign(user, data);
        return Promise.resolve({ count: matches ? 1 : 0 });
      },
    },
    refreshToken: {
      findUnique: ({ where }: { where: { jti: string } }) =>
        Promise.resolve(tokens.find((token) => token.jti === where.jti)),
      create: ({ data }: { data: Omit<StoredToken, 'id' | 'revokedAt'> }) => {
        const token = { ...data, id: data.jti, revokedAt: null };
        tokens.push(token);
        return Promise.resolve(token);
      },
      updateMany: ({
        where,
        data,
      }: {
        where: { id?: string; jti?: string; userId?: string };
        data: { revokedAt: Date };
      }) => {
        const matches = tokens.filter(
          (token) =>
            token.revokedAt === null &&
            (token.id === where.id ||
              token.jti === where.jti ||
              token.userId === where.userId),
        );
        matches.forEach((token) => Object.assign(token, data));
        return Promise.resolve({ count: matches.length });
      },
    },
    $transaction: <T>(run: (tx: unknown) => Promise<T>) => run(prisma),
  };

  return prisma;
}

/**
 * Uses the same prefix and versioning setup as main.ts. The supertest agent
 * keeps cookies like a browser and only sends them to matching paths.
 */
describe('AuthController sessions', () => {
  let app: INestApplication<App>;
  let tokens: StoredToken[];
  let agent: ReturnType<typeof request.agent>;
  let accessToken: string;

  const login = async (password: string) => {
    const device = request.agent(app.getHttpServer());
    const response = await device
      .post('/api/v1/auth/login')
      .send({ ...credentials, password });
    const body = response.body as { accessToken: string };

    return { device, status: response.status, accessToken: body.accessToken };
  };

  beforeEach(async () => {
    tokens = [];
    const user = {
      id: '11111111-1111-4111-8111-111111111111',
      email: credentials.email,
      passwordHash: await argon2.hash(credentials.password),
      isActive: true,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({}), PassportModule],
      controllers: [AuthController],
      providers: [
        AuthService,
        JwtStrategy,
        { provide: PrismaService, useValue: createPrismaFake(user, tokens) },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => settings[key],
            getOrThrow: (key: string) => settings[key],
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix(settings.API_PREFIX);
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: settings.API_VERSION,
    });
    await app.init();

    const session = await login(credentials.password);
    expect(session.status).toBe(200);
    agent = session.device;
    accessToken = session.accessToken;
    // Starting the app and hashing passwords can be slow on a busy machine.
  }, 30_000);

  afterEach(async () => {
    await app.close();
  });

  it('sends the cookie to the refresh route and rotates the session', async () => {
    await agent.post('/api/v1/auth/refresh').expect(200);

    expect(tokens).toHaveLength(2);
    expect(tokens[0].revokedAt).toBeInstanceOf(Date);
    expect(tokens[1].revokedAt).toBeNull();
  });

  it('sends the cookie to the logout route, which revokes and clears it', async () => {
    await agent.post('/api/v1/auth/logout').expect(200);

    expect(tokens).toHaveLength(1);
    expect(tokens[0].revokedAt).toBeInstanceOf(Date);

    await agent.post('/api/v1/auth/refresh').expect(401);
  });

  describe('change password', () => {
    const newPassword = 'new-password-456';

    const changePassword = (body: object) =>
      agent
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(body);

    it('signs out other devices and keeps this one signed in', async () => {
      const other = await login(credentials.password);

      await changePassword({
        currentPassword: credentials.password,
        newPassword,
      }).expect(200);

      await other.device.post('/api/v1/auth/refresh').expect(401);
      await agent.post('/api/v1/auth/refresh').expect(200);
    });

    it('accepts only the new password afterwards', async () => {
      await changePassword({
        currentPassword: credentials.password,
        newPassword,
      }).expect(200);

      expect((await login(credentials.password)).status).toBe(401);
      expect((await login(newPassword)).status).toBe(200);
    });

    it.each([
      ['a wrong current password', 'wrong-password', newPassword],
      [
        'reusing the current password',
        credentials.password,
        credentials.password,
      ],
    ])('rejects %s and changes nothing', async (_case, current, next) => {
      await changePassword({
        currentPassword: current,
        newPassword: next,
      }).expect(400);

      expect((await login(credentials.password)).status).toBe(200);
      await agent.post('/api/v1/auth/refresh').expect(200);
    });

    it('requires a signed-in user', async () => {
      await agent
        .post('/api/v1/auth/change-password')
        .send({ currentPassword: credentials.password, newPassword })
        .expect(401);
    });
  });
});
