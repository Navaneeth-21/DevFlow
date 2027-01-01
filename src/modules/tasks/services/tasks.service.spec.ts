import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';

import { TasksService } from './tasks.service.js';

describe('TasksService', () => {
  it('does not remove a dependency whose predecessor is outside the project', async () => {
    const prisma = {
      project: {
        findFirst: jest.fn(() => Promise.resolve({ id: 'project-id' })),
      },
      taskDependency: {
        findUnique: jest.fn(() =>
          Promise.resolve({
            predecessor: { projectId: 'other-project-id', deletedAt: null },
            successor: { projectId: 'project-id', deletedAt: null },
          }),
        ),
        deleteMany: jest.fn(),
      },
    };
    const service = new TasksService(prisma as never);

    await expect(
      service.removeDependency(
        'workspace-id',
        'project-id',
        'predecessor-id',
        'successor-id',
        'user-id',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.taskDependency.deleteMany).not.toHaveBeenCalled();
  });

  it('filters dependencies to active tasks in the project', async () => {
    const findMany = jest.fn(() => Promise.resolve([])) as jest.MockedFunction<
      (options: unknown) => Promise<unknown[]>
    >;
    const prisma = {
      project: {
        findFirst: jest.fn(() => Promise.resolve({ id: 'project-id' })),
      },
      task: {
        findFirst: jest.fn(() => Promise.resolve({ id: 'task-id' })),
      },
      taskDependency: {
        findMany,
      },
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
    };
    const service = new TasksService(prisma as never);

    await service.getDependencies('workspace-id', 'project-id', 'task-id');

    expect(prisma.taskDependency.findMany.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          predecessor: { projectId: 'project-id', deletedAt: null },
          successor: { deletedAt: null },
        }),
      }),
    );
    expect(prisma.taskDependency.findMany.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          predecessor: { deletedAt: null },
          successor: { projectId: 'project-id', deletedAt: null },
        }),
      }),
    );
  });
});
