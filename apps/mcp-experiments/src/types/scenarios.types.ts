export type Complexity = 'low' | 'medium' | 'high';

export type Sector = 'neabi' | 'napne' | 'library' | 'student_assistance';

export type ExpectedTools = {
  name: string;
  arguments?: Record<string, unknown>;
  optional?: boolean;
  alternatives?: { name: string; arguments?: Record<string, unknown> }[];
  textEquivalents?: Record<string, string[]>;
  after?: string[];
  idFrom?: { tool: string; field: string };
  when?: 'available-material' | 'most-available-material' | 'open-aid-call';
  expectedEmpty?: boolean;
  semanticFields?: ('title' | 'description')[];
  includeEventTitles?: boolean;
  descriptionSources?: { tool: string; field: 'title' | 'name' }[];
};

export type Scenario = {
  id: string;
  name: string;
  prompt: string;
  expectedTools: ExpectedTools[];
  alternativePaths?: ExpectedTools[][];
  complexity: Complexity;
  sectors: Sector[];
};
