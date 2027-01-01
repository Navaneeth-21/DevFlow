import { Injectable } from '@nestjs/common';

import { PaginationDto } from '../../../common/dto/pagination.dto.js';
import { PrismaService } from '../../../database/prisma/prisma.service.js';

const activitySelect = {
  id: true,
  type: true,
  field: true,
  oldValue: true,
  newValue: true,
  dueDateReason: true,
  note: true,
  createdAt: true,
  actor: {
    select: { id: true, firstName: true, lastName: true, avatarUrl: true },
  },
} as const;

@Injectable()
export class TaskActivityService {
  constructor(private readonly prisma: PrismaService) {}

  /** The history of a task, newest first. Access is checked by the guards. */
  async findAll(taskId: string, query: PaginationDto) {
    const where = { taskId };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.taskActivity.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: activitySelect,
      }),
      this.prisma.taskActivity.count({ where }),
    ]);

    const names = await this.findNames(rows);
    const withName = (value: string | null) =>
      value === null ? null : { value, name: names.get(value) ?? null };

    return {
      activities: rows.map(({ oldValue, newValue, ...activity }) => ({
        ...activity,
        from: withName(oldValue),
        to: withName(newValue),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        hasNextPage: query.page * query.limit < total,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  /** Current names of the people and tasks that the history stores as IDs. */
  private async findNames(
    rows: {
      type: string;
      field: string | null;
      oldValue: string | null;
      newValue: string | null;
    }[],
  ): Promise<Map<string, string>> {
    const idsIn = (matching: typeof rows) => [
      ...new Set(
        matching
          .flatMap(({ oldValue, newValue }) => [oldValue, newValue])
          .filter((id) => id !== null),
      ),
    ];
    const userIds = idsIn(rows.filter(({ field }) => field === 'assignee'));
    const taskIds = idsIn(
      rows.filter(({ type }) => type.startsWith('DEPENDENCY_')),
    );

    const [users, tasks] = await Promise.all([
      userIds.length
        ? this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, firstName: true, lastName: true },
          })
        : [],
      taskIds.length
        ? this.prisma.task.findMany({
            where: { id: { in: taskIds } },
            select: { id: true, title: true },
          })
        : [],
    ]);

    return new Map([
      ...users.map(
        ({ id, firstName, lastName }) =>
          [id, `${firstName} ${lastName}`] as const,
      ),
      ...tasks.map(({ id, title }) => [id, title] as const),
    ]);
  }
}
