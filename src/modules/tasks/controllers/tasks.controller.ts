import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { PaginationDto } from '../../../common/dto/pagination.dto.js';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';

import { WorkspaceAccessGuard } from '../../workspaces/guards/workspace-access.guard.js';

import { TaskAccessGuard } from '../guards/task-access-guard.js';

import { CreateTaskDto } from '../dto/create-task.dto.js';
import { UpdateTaskDto } from '../dto/update-task.dto.js';
import { TaskQueryDto } from '../dto/task-query.dto.js';
import { CreateTaskDependencyDto } from '../dto/create-task-dependency.dto.js';

import { TaskActivityService } from '../services/task-activity.service.js';
import { TasksService } from '../services/tasks.service.js';

interface AuthenticatedRequest {
  user: {
    userId: string;
  };
}

@Controller('workspaces/:workspaceId/projects/:projectId/tasks')
@UseGuards(JwtAuthGuard, WorkspaceAccessGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly taskActivityService: TaskActivityService,
  ) {}

  @Post()
  create(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasksService.create(
      workspaceId,
      projectId,
      request.user.userId,
      dto,
    );
  }

  @Get()
  findAll(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Query() query: TaskQueryDto,
  ) {
    return this.tasksService.findAll(workspaceId, projectId, query);
  }

  @Get(':taskId')
  @UseGuards(TaskAccessGuard)
  findOne(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
  ) {
    return this.tasksService.findOne(workspaceId, projectId, taskId);
  }

  @Patch(':taskId')
  @UseGuards(TaskAccessGuard)
  update(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(
      workspaceId,
      projectId,
      taskId,
      request.user.userId,
      dto,
    );
  }

  @Delete(':taskId')
  @UseGuards(TaskAccessGuard)
  remove(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasksService.remove(
      workspaceId,
      projectId,
      taskId,
      request.user.userId,
    );
  }

  @Get(':taskId/activity')
  @UseGuards(TaskAccessGuard)
  getActivity(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Query() query: PaginationDto,
  ) {
    return this.taskActivityService.findAll(taskId, query);
  }

  @Post(':taskId/dependencies')
  @UseGuards(TaskAccessGuard)
  addDependency(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateTaskDependencyDto,
  ) {
    return this.tasksService.addDependency(
      workspaceId,
      projectId,
      taskId,
      request.user.userId,
      dto,
    );
  }

  @Get(':taskId/dependencies')
  @UseGuards(TaskAccessGuard)
  getDependencies(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
  ) {
    return this.tasksService.getDependencies(workspaceId, projectId, taskId);
  }

  @Delete(':taskId/dependencies/:predecessorId')
  @UseGuards(TaskAccessGuard)
  removeDependency(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('predecessorId', new ParseUUIDPipe())
    predecessorId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasksService.removeDependency(
      workspaceId,
      projectId,
      predecessorId,
      taskId,
      request.user.userId,
    );
  }
}
