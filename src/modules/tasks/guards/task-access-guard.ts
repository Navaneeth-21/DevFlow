import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../database/prisma/prisma.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface TaskRequest {
  params: {
    workspaceId?: string;
    projectId?: string;
    taskId?: string;
  };
}

@Injectable()
export class TaskAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TaskRequest>();

    const { workspaceId, projectId, taskId } = request.params;

    if (!workspaceId || !projectId) {
      throw new NotFoundException('Workspace or project ID is required');
    }

    if (!UUID_REGEX.test(workspaceId) || !UUID_REGEX.test(projectId)) {
      throw new BadRequestException('Invalid workspace or project ID');
    }

    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (!taskId) {
      return true;
    }

    if (!UUID_REGEX.test(taskId)) {
      throw new BadRequestException('Invalid task ID');
    }

    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        projectId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return true;
  }
}
