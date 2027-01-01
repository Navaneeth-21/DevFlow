import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { rejectDuplicates } from '../../../common/utils/unique-violation.js';
import { PrismaService } from '../../../database/prisma/prisma.service.js';

import { CreateProjectDto } from '../dto/create-project.dto.js';
import { UpdateProjectDto } from '../dto/update-project.dto.js';
import { ListProjectsDto } from '../dto/list-projects.dto.js';

const projectSelect = {
  id: true,
  workspaceId: true,
  createdById: true,
  name: true,
  description: true,
  status: true,
  startDate: true,
  endDate: true,
  archivedAt: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  lead: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  teams: {
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      name: 'asc',
    },
  },
} as const;

const activeTaskCount = {
  select: {
    tasks: {
      where: {
        deletedAt: null,
      },
    },
  },
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly nameInUse = () =>
    new ConflictException(
      'A project with this name already exists in the workspace',
    );

  private parseDate(value?: string | null): Date | null | undefined {
    if (value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    return new Date(value);
  }

  private validateDateRange(
    startDate?: string | null,
    endDate?: string | null,
  ): void {
    if (!startDate || !endDate) {
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (start > end) {
      throw new ConflictException(
        'Project start date cannot be after the end date',
      );
    }
  }

  async create(
    workspaceId: string,
    createdById: string,
    dto: CreateProjectDto,
  ) {
    const name = dto.name.trim();

    this.validateDateRange(dto.startDate, dto.endDate);

    const workspace = await this.prisma.workspace.findFirst({
      where: {
        id: workspaceId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const existingProject = await this.prisma.project.findFirst({
      where: {
        workspaceId,
        name,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (existingProject) {
      throw this.nameInUse();
    }

    const leadId = dto.leadId ?? createdById;
    const teamIds = dto.teamIds ?? [];

    await this.validateLead(workspaceId, leadId);
    await this.validateTeams(workspaceId, teamIds);

    const project = await rejectDuplicates(
      this.prisma.project.create({
        data: {
          workspaceId,
          createdById,
          leadId,
          teams: {
            connect: teamIds.map((id) => ({ id })),
          },
          name,
          description: dto.description?.trim() || null,
          status: dto.status,
          startDate: this.parseDate(dto.startDate),
          endDate: this.parseDate(dto.endDate),
        },
        select: projectSelect,
      }),
      this.nameInUse,
    );

    return {
      project,
    };
  }

  async findAll(workspaceId: string, dto: ListProjectsDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    const skip = (page - 1) * limit;

    const includeArchived = dto.includeArchived === 'true';

    const where = {
      workspaceId,
      deletedAt: null,
      ...(dto.status
        ? {
            status: dto.status,
          }
        : {}),
      ...(dto.leadId && { leadId: dto.leadId }),
      ...(dto.teamId && { teams: { some: { id: dto.teamId } } }),
      ...(includeArchived
        ? {}
        : {
            archivedAt: null,
          }),
    };

    const [projects, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          ...projectSelect,
          _count: activeTaskCount,
        },
      }),

      this.prisma.project.count({
        where,
      }),
    ]);

    return {
      projects,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(workspaceId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
        deletedAt: null,
      },
      select: {
        ...projectSelect,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatarUrl: true,
          },
        },
        _count: activeTaskCount,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return {
      project,
    };
  }

  async update(workspaceId: string, projectId: string, dto: UpdateProjectDto) {
    this.validateDateRange(dto.startDate, dto.endDate);

    const existingProject = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
        deletedAt: null,
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
      },
    });

    if (!existingProject) {
      throw new NotFoundException('Project not found');
    }

    const startDate =
      dto.startDate !== undefined
        ? this.parseDate(dto.startDate)
        : existingProject.startDate;

    const endDate =
      dto.endDate !== undefined
        ? this.parseDate(dto.endDate)
        : existingProject.endDate;

    if (startDate && endDate && startDate > endDate) {
      throw new ConflictException(
        'Project start date cannot be after the end date',
      );
    }

    const data = {
      ...(dto.name !== undefined
        ? {
            name: dto.name.trim(),
          }
        : {}),

      ...(dto.description !== undefined
        ? {
            description: dto.description?.trim() || null,
          }
        : {}),

      ...(dto.status !== undefined
        ? {
            status: dto.status,
          }
        : {}),

      ...(dto.startDate !== undefined
        ? {
            startDate: this.parseDate(dto.startDate),
          }
        : {}),

      ...(dto.endDate !== undefined
        ? {
            endDate: this.parseDate(dto.endDate),
          }
        : {}),

      ...(dto.leadId !== undefined && { leadId: dto.leadId }),

      ...(dto.teamIds !== undefined && {
        teams: { set: dto.teamIds.map((id) => ({ id })) },
      }),
    };

    if (dto.leadId !== undefined) {
      await this.validateLead(workspaceId, dto.leadId);
    }

    if (dto.teamIds !== undefined) {
      await this.validateTeams(workspaceId, dto.teamIds);
    }

    if (dto.name !== undefined) {
      const duplicate = await this.prisma.project.findFirst({
        where: {
          workspaceId,
          name: dto.name.trim(),
          id: {
            not: projectId,
          },
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      if (duplicate) {
        throw this.nameInUse();
      }
    }

    const project = await rejectDuplicates(
      this.prisma.project.update({
        where: {
          id: projectId,
        },
        data,
        select: projectSelect,
      }),
      this.nameInUse,
    );

    return {
      project,
    };
  }

  async archive(workspaceId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
        deletedAt: null,
      },
      select: {
        id: true,
        archivedAt: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (project.archivedAt) {
      throw new ConflictException('Project is already archived');
    }

    const archivedProject = await this.prisma.project.update({
      where: {
        id: projectId,
      },
      data: {
        archivedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        archivedAt: true,
      },
    });

    return {
      project: archivedProject,
    };
  }

  async restore(workspaceId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        workspaceId,
        deletedAt: null,
      },
      select: {
        id: true,
        archivedAt: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (!project.archivedAt) {
      throw new ConflictException('Project is not archived');
    }

    const restoredProject = await this.prisma.project.update({
      where: {
        id: projectId,
      },
      data: {
        archivedAt: null,
      },
      select: {
        id: true,
        name: true,
        archivedAt: true,
      },
    });

    return {
      project: restoredProject,
    };
  }

  async remove(workspaceId: string, projectId: string) {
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

    await this.prisma.project.update({
      where: {
        id: projectId,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    return {
      message: 'Project deleted successfully',
    };
  }

  private async validateLead(workspaceId: string, userId: string) {
    const membership = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { userId: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'The project lead must belong to the workspace',
      );
    }
  }

  private async validateTeams(workspaceId: string, teamIds: string[]) {
    if (teamIds.length === 0) {
      return;
    }

    const found = await this.prisma.team.count({
      where: { workspaceId, id: { in: teamIds } },
    });

    if (found !== teamIds.length) {
      throw new NotFoundException(
        'One or more teams were not found in this workspace',
      );
    }
  }
}
