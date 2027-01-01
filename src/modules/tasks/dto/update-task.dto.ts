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
  IsEnum,
  ValidateIf,
} from 'class-validator';

import { IsCalendarDate } from '../../../common/validators/is-calendar-date.js';

import {
  DueDateReason,
  TaskPriority,
  TaskStatus,
} from '../../../../generated/prisma/client.js';

const IsSent = () => ValidateIf((_dto, value) => value !== undefined);

export class UpdateTaskDto {
  @IsSent()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsSent()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @IsSent()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsDecimal()
  estimatedHours?: string | null;

  @IsSent()
  @IsInt()
  @Min(0)
  @Max(100)
  progress?: number;

  @IsOptional()
  @IsCalendarDate()
  dueDate?: string | null;

  /** Required when a due date that was already set is moved or removed. */
  @IsOptional()
  @IsEnum(DueDateReason)
  dueDateReason?: DueDateReason;

  /** Explains the reason. Required when the reason is OTHER. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  dueDateNote?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;
}
