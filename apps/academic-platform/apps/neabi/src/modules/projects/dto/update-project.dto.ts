import { rangeError, validDateRange } from '../../date-range.js';
import z from 'zod';
import { projectFields } from './create-project.dto.js';

export const updateProjectSchema = projectFields
  .partial()
  .refine(validDateRange, rangeError);

export type UpdateProjectDto = z.infer<typeof updateProjectSchema>;
