import { rangeError, validDateRange } from '../../date-range.js';
import z from 'zod';
import { eventFields } from './create-event.dto.js';

export const updateEventSchema = eventFields
  .partial()
  .refine(validDateRange, rangeError);

export type UpdateEventDto = z.infer<typeof updateEventSchema>;
