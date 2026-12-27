import z from 'zod';
import { materialFields } from './create-material.dto.js';

export const updateMaterialSchema = materialFields
  .omit({ availableQuantity: true })
  .partial();

export type UpdateMaterialDto = z.infer<typeof updateMaterialSchema>;
