import z from 'zod';
import { CallStatus } from '../../../generated/prisma/enums.js';

export const createAidCallFields = z.strictObject({
  title: z.string().min(3),
  modality: z.string().min(3),
  status: z.enum(CallStatus),
  openAt: z.iso.date(),
  closesAt: z.iso.date(),
});

export const createAidCallSchema = createAidCallFields
  .extend({
    status: createAidCallFields.shape.status.default('OPEN'),
  })
  .refine((data) => new Date(data.closesAt) > new Date(data.openAt), {
    message: 'closesAt must be after openAt',
    path: ['closesAt'],
  });

export type CreateAidCallDto = z.infer<typeof createAidCallSchema>;
