import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';

import { CommentAccessGuard } from './comments/guards/comment-access.guard.js';
import { TeamAccessGuard } from './teams/guards/team-access.guard.js';
import { WorkspaceAccessGuard } from './workspaces/guards/workspace-access.guard.js';

const validId = '11111111-1111-4111-8111-111111111111';

function contextWithRequest(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

describe('access guard identifier validation', () => {
  it.each([
    [
      'workspace',
      () =>
        new WorkspaceAccessGuard(
          {} as never,
          { getAllAndOverride: jest.fn(() => undefined) } as never,
        ),
      { user: { userId: validId }, params: { workspaceId: 'invalid' } },
    ],
    [
      'team',
      () => new TeamAccessGuard({} as never),
      { params: { workspaceId: validId, teamId: 'invalid' } },
    ],
    [
      'comment',
      () => new CommentAccessGuard({} as never),
      { user: { userId: validId }, params: { taskId: 'invalid' } },
    ],
  ])(
    'rejects invalid %s ids before database access',
    async (_name, createGuard, request) => {
      const guard = createGuard();

      await expect(
        guard.canActivate(contextWithRequest(request)),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('rejects an invalid comment id before loading the task', async () => {
    const prisma = { task: { findFirst: jest.fn() } };
    const guard = new CommentAccessGuard(prisma as never);

    await expect(
      guard.canActivate(
        contextWithRequest({
          user: { userId: validId },
          params: { taskId: validId, commentId: 'invalid' },
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.task.findFirst).not.toHaveBeenCalled();
  });
});
