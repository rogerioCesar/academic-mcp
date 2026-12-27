import z from 'zod';

export const materialFields = z.strictObject({
  title: z.string().min(1),
  author: z.string().optional(),
  category: z.string().min(1),
  type: z.string().optional(),
  description: z.string().optional(),
  accessibleFormat: z.string().optional(),
  totalQuantity: z.number().int().positive(),
  availableQuantity: z.number().int().nonnegative().optional(),
});

export const createMaterialSchema = materialFields
  .extend({
    totalQuantity: materialFields.shape.totalQuantity.default(1),
  })
  .refine(
    ({ availableQuantity, totalQuantity }) =>
      availableQuantity === undefined || availableQuantity <= totalQuantity,
    {
      message: 'Available quantity cannot exceed total quantity',
      path: ['availableQuantity'],
    },
  );

export type CreateMaterialDto = z.infer<typeof createMaterialSchema>;
