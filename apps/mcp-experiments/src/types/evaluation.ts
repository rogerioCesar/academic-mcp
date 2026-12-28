import { z } from 'zod';

export type EvaluationInput = {
  prompt: string;
  referenceTime: string;
  finalAnswer: string | null;
  draftedText: { field: string; text: string }[];
  observations: unknown[];
};

export const dimensions = [
  'completeness',
  'fidelity',
  'appropriateness',
] as const;
const dimension = z.strictObject({
  score: z.number().int().min(0).max(4).nullable(),
  reasoning: z.string().trim().min(1),
  evidence: z.array(z.string().trim().min(1)),
});
export const judgment = z.strictObject({
  completeness: dimension,
  fidelity: dimension,
  appropriateness: dimension,
});
export type EvaluationResult = z.infer<typeof judgment>;
