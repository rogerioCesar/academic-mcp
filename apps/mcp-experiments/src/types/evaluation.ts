export type EvaluationInput = {
  prompt: string;
  referenceTime: string;
  finalAnswer: string | null;
  draftedText: { field: string; text: string }[];
};

export type EvaluationResult = {
  language: {
    score: number | null;
    reasoning: string;
    evidence: string[];
  };
  passed: boolean | null;
};
