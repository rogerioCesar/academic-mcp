import { rangeError, validDateRange } from '../../date-range.js';
import z from 'zod';
import { EventStatus } from '../../../generated/prisma/enums.js';

export const eventFields = z.strictObject({
  projectId: z.uuid().optional(),
  title: z.string().min(3),
  description: z.string().min(3),
  location: z.string().min(3),
  status: z.enum(EventStatus),
  startDate: z.iso.datetime({ offset: true }),
  endDate: z.iso.datetime({ offset: true }),
});

export const createEventSchema = eventFields
  .extend({
    status: eventFields.shape.status.default('PLANNED'),
  })
  .refine(validDateRange, rangeError);

export type CreateEventDto = z.infer<typeof createEventSchema>;
