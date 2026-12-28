export enum DescriptionType {
  CONCISE = 'concise',
  MODERATE = 'moderate',
  DETAILED = 'detailed',
  COORDINATED = 'coordinated',
}

export type ToolDescription = Record<DescriptionType, string>;
