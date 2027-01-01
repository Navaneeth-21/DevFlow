import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';

import { TaskAccessGuard } from './task-access-guard.js';

const validId = '11111111-1111-4111-8111-111111111111';

function contextWithParams(params: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ params }) }),
  } as ExecutionContext;
}

describe('TaskAccessGuard', () => {
  it('rejects invalid identifiers before querying Prisma', async () => {
    const prisma = { project: { findFirst: jest.fn() } };
    const guard = new TaskAccessGuard(prisma as never);

    await expect(
      guard.canActivate(
        contextWithParams({ workspaceId: 'invalid', projectId: validId }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.project.findFirst).not.toHaveBeenCalled();
  });

  it('allows a valid project route without a task id', async () => {
    const prisma = {
      project: { findFirst: jest.fn(() => Promise.resolve({ id: validId })) },
    };
    const guard = new TaskAccessGuard(prisma as never);

    await expect(
      guard.canActivate(
        contextWithParams({ workspaceId: validId, projectId: validId }),
      ),
    ).resolves.toBe(true);
  });
});
