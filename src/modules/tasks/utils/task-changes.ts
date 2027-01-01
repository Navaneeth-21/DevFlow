import type { Prisma } from '../../../../generated/prisma/client.js';

interface TrackedTask {
  title: string;
  description: string | null;
  status: string;
  priority: string;
  estimatedHours: Prisma.Decimal | null;
  progress: number;
  dueDate: Date | null;
  assignee: { id: string } | null;
}

export interface TaskChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

/** The fields kept in the task history, as the text stored there. */
const toHistoryValues = (task: TrackedTask): Record<string, string | null> => ({
  title: task.title,
  description: task.description,
  status: task.status,
  priority: task.priority,
  estimatedHours: task.estimatedHours?.toString() ?? null,
  progress: String(task.progress),
  dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null,
  assignee: task.assignee?.id ?? null,
});

/** Compares a task as it was stored before and after an update. */
export function getTaskChanges(
  before: TrackedTask,
  after: TrackedTask,
): TaskChange[] {
  const oldValues = toHistoryValues(before);
  const newValues = toHistoryValues(after);

  return Object.keys(newValues)
    .filter((field) => oldValues[field] !== newValues[field])
    .map((field) =>
      // Long texts are not copied. The history only says that they changed.
      field === 'description'
        ? { field, oldValue: null, newValue: null }
        : { field, oldValue: oldValues[field], newValue: newValues[field] },
    );
}
