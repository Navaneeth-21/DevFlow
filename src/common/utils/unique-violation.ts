import { Prisma } from '../../../generated/prisma/client.js';

/**
 * True when the database refused a duplicate value. Needed even after checking
 * first, because two requests can pass the check at the same moment.
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** Runs a write and reports a duplicate value with the given error. */
export async function rejectDuplicates<T>(
  write: Promise<T>,
  createError: () => Error,
): Promise<T> {
  try {
    return await write;
  } catch (error) {
    throw isUniqueViolation(error) ? createError() : error;
  }
}
