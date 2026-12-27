import z from 'zod';
import { TechnologyStatus } from '../../../generated/prisma/enums.js';

export const technologyFields = z.strictObject({
  name: z.string().min(1),
  description: z.string().min(1),
  type: z.string().min(1),
  quantity: z.number().int().positive(),
  availableQuantity: z.number().int().nonnegative().optional(),
  status: z.enum(TechnologyStatus),
});

export const createTechnologySchema = technologyFields.extend({
  quantity: technologyFields.shape.quantity.default(1),
  status: technologyFields.shape.status.default(TechnologyStatus.AVAILABLE),
});

export type CreateTechnologyDto = z.infer<typeof createTechnologySchema>;
