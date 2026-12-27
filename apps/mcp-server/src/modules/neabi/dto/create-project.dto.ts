import { rangeError, validDateRange } from '../date-range.js';
import z from 'zod';
import { ProjectStatus, ProjectType } from '../types/project.types.js';

export const projectFields = z.strictObject({
  title: z.string().min(3),
  description: z.string().min(3),
  type: z.enum(ProjectType),
  status: z.enum(ProjectStatus),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});

export const createProjectSchema = projectFields
  .extend({
    status: projectFields.shape.status.default(ProjectStatus.PLANNING),
  })
  .refine(validDateRange, rangeError);

export type CreateProjectDto = z.infer<typeof createProjectSchema>;
