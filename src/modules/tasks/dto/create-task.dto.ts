import {
  IsDecimal,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { IsCalendarDate } from '../../../common/validators/is-calendar-date.js';

import {
  TaskPriority,
  TaskStatus,
} from '../../../../generated/prisma/client.js';

import { IsEnum } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsDecimal()
  estimatedHours?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progress?: number;

  @IsOptional()
  @IsCalendarDate()
  dueDate?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}
