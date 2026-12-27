import z from 'zod';
import { technologyFields } from './create-technology.dto.js';

export const updateTechnologySchema = technologyFields.partial();

export type UpdateTechnologyDto = z.infer<typeof updateTechnologySchema>;
