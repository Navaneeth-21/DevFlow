import { describe, expect, it, jest } from '@jest/globals';

import { TeamsService } from './teams.service.js';

describe('TeamsService', () => {
  it('paginates teams and returns navigation metadata', async () => {
    const findMany = jest.fn<(args: unknown) => Promise<{ id: string }[]>>(() =>
      Promise.resolve([{ id: 'team-id' }]),
    );
    const count = jest.fn<(args: unknown) => Promise<number>>(() =>
      Promise.resolve(5),
    );
    const prisma = {
      $transaction: jest.fn((operations: Promise<unknown>[]) =>
        Promise.all(operations),
      ),
      team: { findMany, count },
    };
    const service = new TeamsService(prisma as never);

    await expect(
      service.findAll('workspace-id', { page: 2, limit: 2 }),
    ).resolves.toEqual({
      teams: [{ id: 'team-id' }],
      pagination: {
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      },
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 2, take: 2 }),
    );
    expect(count).toHaveBeenCalledWith({
      where: { workspaceId: 'workspace-id' },
    });
  });
});
