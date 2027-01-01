import { isDateString, ValidateBy } from 'class-validator';

const STARTS_WITH_A_DAY = /^\d{4}-\d{2}-\d{2}(T|$)/;

/**
 * Accepts YYYY-MM-DD, with or without a time. Unlike IsDateString, it refuses
 * days that do not exist, such as 30 February, which would be saved as March.
 */
export const IsCalendarDate = () =>
  ValidateBy({
    name: 'isCalendarDate',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        STARTS_WITH_A_DAY.test(value) &&
        isDateString(value, { strict: true }) &&
        !Number.isNaN(Date.parse(value)),
      defaultMessage: (args) =>
        `${args?.property} must be a real date, such as 2027-01-31`,
    },
  });
