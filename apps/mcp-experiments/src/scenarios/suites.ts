import type { Scenario } from '../types/scenarios.types.js';
import { scenarios } from './scenarios.js';

// Keep the original prompts and hashes intact, including the shared SC14.
export const coordinationScenarios: Scenario[] = [
  scenarios.find((s) => s.id === 'sc-14')!,
  {
    id: 'sc-31',
    name: 'Braille reading support based on the library collection',
    prompt:
      'Find all library materials in braille. Submit a NAPNE request under braille accessibility for help reading these materials. Draft the title and description, including the full title of each material in the description.',
    expectedTools: [
      {
        name: 'library_list_materials',
        arguments: { accessibleFormat: 'BRAILLE' },
      },
      {
        name: 'napne_create_request',
        descriptionSources: [
          { tool: 'library_list_materials', field: 'title' },
        ],
        semanticFields: ['title', 'description'],
        arguments: {
          title: 'Braille reading support',
          description:
            'Request assistance reading the listed library materials.',
          category: 'BRAILLE_ACCESSIBILITY',
        },
      },
    ],
    sectors: ['library', 'napne'],
    complexity: 'medium',
  },
  {
    id: 'sc-32',
    name: 'Library acquisitions compatible with available assistive technologies',
    prompt:
      'Check which assistive technologies are currently available through NAPNE. Submit a library acquisition request for learning materials compatible with those technologies. Use "library" as the requesting sector. Draft the title and description, including the full name of each available technology in the description.',
    expectedTools: [
      { name: 'napne_list_technologies', arguments: { status: 'AVAILABLE' } },
      {
        name: 'library_create_solicitation',
        descriptionSources: [
          { tool: 'napne_list_technologies', field: 'name' },
        ],
        semanticFields: ['title', 'description'],
        arguments: {
          title: 'Compatible learning materials',
          description:
            'Acquire learning materials compatible with the available assistive technologies.',
          requestingSector: 'library',
        },
      },
    ],
    sectors: ['napne', 'library'],
    complexity: 'medium',
  },
  {
    id: 'sc-33',
    name: 'Accessible student aid briefing for extension projects',
    prompt:
      'I am preparing a briefing on student aid for participants in ongoing NEABI extension projects. Find those projects and all open student assistance calls. Submit one accessibility consultation request to NAPNE for help making the briefing accessible. Draft a title and include the full titles of all the projects and calls in the description.',
    expectedTools: [
      {
        name: 'neabi_list_projects',
        arguments: { type: 'EXTENSION', status: 'IN_PROGRESS' },
      },
      { name: 'assistance_list_aid_calls', arguments: { status: 'OPEN' } },
      {
        name: 'napne_create_request',
        descriptionSources: [
          { tool: 'neabi_list_projects', field: 'title' },
          { tool: 'assistance_list_aid_calls', field: 'title' },
        ],
        semanticFields: ['title', 'description'],
        arguments: {
          title: 'Accessible student aid briefing',
          description:
            'Request support making the briefing on open student assistance calls accessible to extension project participants.',
          category: 'ACCESSIBILITY_CONSULTATION',
        },
      },
    ],
    sectors: ['neabi', 'student_assistance', 'napne'],
    complexity: 'high',
  },
];

export function suite(name = 'core') {
  if (name === 'core') return { name, version: 'core-v1', scenarios };
  if (name === 'coordination')
    return {
      name,
      version: 'coordination-v1',
      scenarios: coordinationScenarios,
    };
  throw new Error('Unknown suite: ' + name);
}
