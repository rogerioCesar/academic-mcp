import { BadRequestException } from '@nestjs/common';
import { rangeError, validDateRange } from './date-range.js';

export function validateSchedule(
  changes: { startDate?: string; endDate?: string },
  current?: { startDate: Date; endDate: Date },
  dateOnly = false,
) {
  if (!changes.startDate && !changes.endDate) return;

  // Project dates use calendar days even if legacy rows include a time.
  const stored = (date: Date) =>
    date.toISOString().slice(0, dateOnly ? 10 : undefined);
  const startDate = changes.startDate ?? (current && stored(current.startDate));
  const endDate = changes.endDate ?? (current && stored(current.endDate));

  if (!validDateRange({ startDate, endDate })) {
    throw new BadRequestException(rangeError.message);
  }
}
