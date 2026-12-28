import 'reflect-metadata';
import { expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { coordinationScenarios } from '../../mcp-experiments/src/scenarios/suites.js';
import {
  protocol,
  vocabulary,
} from '../../mcp-experiments/src/benchmark/protocol.js';
import { createRequestSchema } from '../../academic-platform/apps/napne/src/modules/requests/dto/create-request.dto.js';
import { createSolicitationSchema } from '../../academic-platform/apps/library/src/modules/solicitations/dto/create-solicitation.dto.js';
import { scenarios } from '../../mcp-experiments/src/scenarios/scenarios.js';
import { benchmarkReference } from '../../mcp-experiments/src/scenarios/reference.js';
import { matches } from '../../mcp-experiments/src/evaluators/contracts.js';
import {
  binding,
  descriptionSources,
} from '../../mcp-experiments/src/evaluators/dependencies.js';
import { filteredRows } from '../../mcp-experiments/src/evaluators/queries.js';
import { baseline } from '../../academic-platform/benchmark/state.js';
import { buildLibraryFixtures } from '../../academic-platform/apps/library/prisma/fixtures.js';
import { buildStudentAssistanceFixtures } from '../../academic-platform/apps/student-assistance/prisma/fixtures.js';
import { buildNapneFixtures } from '../../academic-platform/apps/napne/prisma/fixtures.js';
import { buildNeabiFixtures } from '../../academic-platform/apps/neabi/prisma/fixtures.js';
import { LoansTools } from '../src/modules/library/tools/loans.tools.js';
import { MaterialsTools } from '../src/modules/library/tools/materials.tools.js';
import { SolicitationsTools } from '../src/modules/library/tools/solicitations.tools.js';
import { RequestsTools } from '../src/modules/napne/tools/requests.tools.js';
import { TechnologiesTools } from '../src/modules/napne/tools/technologies.tools.js';
import { EventsTools } from '../src/modules/neabi/tools/events.tools.js';
import { ProjectsTools } from '../src/modules/neabi/tools/projects.tools.js';
import { AidCallsTools } from '../src/modules/student-assistance/tools/aid-calls.tools.js';
import { ApplicationsTools } from '../src/modules/student-assistance/tools/applications.tools.js';
const controllers = [
  LoansTools,
  MaterialsTools,
  SolicitationsTools,
  RequestsTools,
  TechnologiesTools,
  EventsTools,
  ProjectsTools,
  AidCallsTools,
  ApplicationsTools,
];

const schemas = new Map<string, ZodType>();
for (const { prototype } of controllers) {
  for (const key of Object.getOwnPropertyNames(prototype)) {
    const method = Object.getOwnPropertyDescriptor(prototype, key)?.value;
    if (typeof method !== 'function') continue;
    const metadata = Reflect.getOwnMetadata('nestjs:mcp:primitive', method);
    if (metadata)
      schemas.set(metadata.options.name, metadata.options.inputSchema);
  }
}

const { materials, loans, solicitations } = buildLibraryFixtures();
const { applications, aidCalls } = buildStudentAssistanceFixtures();
const { technologies, requests } = buildNapneFixtures();
const { events, projects } = buildNeabiFixtures();
const initial = baseline(benchmarkReference);
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {
  library_list_materials: materials,
  library_list_loans: loans,
  library_list_solicitations: solicitations,
  assistance_list_aid_calls: aidCalls,
  assistance_list_student_applications: applications,
  napne_list_requests: requests,
  napne_list_technologies: technologies,
  neabi_list_events: events,
  neabi_list_projects: projects,
};

// The REST services use insensitive substring matching only for these text fields.
function query(table: Row[], args: Row) {
  return table.filter((row) =>
    Object.entries(args).every(([key, value]) =>
      ['title', 'location'].includes(key)
        ? String(row[key]).toLowerCase().includes(String(value).toLowerCase())
        : row[key] === value,
    ),
  );
}

// Cardinalities in prompt order for a fresh database, independent of the oracle.
const counts = [
  [0],
  [1],
  [],
  [],
  [1],
  [1],
  [1],
  [],
  [5],
  [1],
  [3, 1],
  [2, 4],
  [5, 3],
  [2],
  [1, 1],
  [1],
  [3, 5],
  [3],
  [2, 4],
  [1, 1],
  [3, 1, 2],
  [2, 3, 2],
  [1, 4, 3],
  [4],
  [1, 1, 5, 3, 4],
  [3, 1, 4],
  [4, 3, 5, 1],
  [],
  [1, 1, 4, 2],
  [4, 3, 2, 5],
];

it('preserves the balanced design, identifiers and conditional cases', () => {
  expect(scenarios.map((s) => s.id)).toEqual(
    counts.map((_, i) => 'sc-' + (i + 1)),
  );
  expect(scenarios.map((s) => s.complexity)).toEqual(
    counts.map((_, i) => ['low', 'medium', 'high'][Math.floor(i / 10)]),
  );
  expect(
    scenarios
      .filter((s) => s.expectedTools.some((t) => t.when))
      .map((s) => s.id),
  ).toEqual(['sc-2', 'sc-10', 'sc-22']);
});

const all = [...scenarios, ...coordinationScenarios.slice(1)];
const expectedSizes = [...counts, [1], [4], [1, 5]];
for (const [index, scenario] of all.entries()) {
  it(
    scenario.id + ' matches registered MCP schemas, sectors and initial data',
    () => {
      const sectors = scenario.expectedTools
        .map((t) => t.name.split('_')[0])
        .map((s) => (s === 'assistance' ? 'student_assistance' : s));
      expect([...new Set(sectors)].sort()).toEqual(
        [...scenario.sectors].sort(),
      );
      for (const name of schemas.keys())
        expect(scenario.prompt).not.toContain(name);
      expect(scenario.prompt).not.toMatch(/[a-f0-9]{8}-[a-f0-9]{4}-/i);
      const sizes: number[] = [];
      let rows: Row[] = [];
      for (const tool of scenario.expectedTools) {
        const args: Row = { ...tool.arguments };
        if (tables[tool.name]) {
          rows = query(tables[tool.name], args);
          const reference = filteredRows(initial, tool.name, args);
          expect(reference?.map((r) => r.id).sort()).toEqual(
            rows.map((r) => r.id).sort(),
          );
          sizes.push(rows.length);
          expect(Boolean(tool.expectedEmpty)).toBe(rows.length === 0);
        }
        if (tool.when === 'open-aid-call') {
          const [call] = rows;
          expect(call.status).toBe('OPEN');
          expect(
            new Date(benchmarkReference) >= (call.openAt as Date) &&
              new Date(benchmarkReference) <= (call.closesAt as Date),
          ).toBe(true);
          expect(
            applications.some(
              (a) =>
                a.studentId === args.studentId &&
                a.callId === call.id &&
                a.status !== 'CANCELLED',
            ),
          ).toBe(false);
          args.callId = call.id;
        } else if (tool.when) {
          const [best, second] = rows.toSorted(
            (a, b) => Number(b.availableQuantity) - Number(a.availableQuantity),
          );
          expect(Number(best.availableQuantity)).toBeGreaterThan(
            Number(second?.availableQuantity ?? 0),
          );
          expect(
            loans.some(
              (l) =>
                l.materialId === best.id &&
                l.userId === args.userId &&
                ['ACTIVE', 'OVERDUE'].includes(String(l.status)),
            ),
          ).toBe(false);
          expect(Date.parse(String(args.dueDate))).toBeGreaterThan(
            Date.parse(benchmarkReference),
          );
          args.materialId = best.id;
        }
        if (tool.name === 'napne_create_request')
          expect(requests.some((r) => r.category === args.category)).toBe(true);
        for (const field of ['studentId', 'userId', 'requesterId'])
          if (field in args) {
            expect(typeof args[field]).toBe('string');
            expect(scenario.prompt).toContain(args[field]);
          }
        expect(schemas.has(tool.name)).toBe(true);
        const parsed = schemas.get(tool.name)!.parse(args) as Row;
        // Applying the actual MCP creation defaults must preserve the score.
        expect(matches(tool, parsed, binding(tool)?.field), tool.name).toBe(
          true,
        );
      }
      expect(sizes).toEqual(expectedSizes[index]);
    },
  );
}

it('derives each transfer from actual seed data, absent from the prompt, with a valid destination', () => {
  expect(coordinationScenarios[0]).toBe(scenarios[13]);
  for (const sc of coordinationScenarios) {
    const target = sc.expectedTools.at(-1)!;
    const inputs = descriptionSources(target);
    expect(inputs).toHaveLength(sc.id === 'sc-33' ? 2 : 1);
    const values = inputs.flatMap(({ tool, field }) => {
      const source = sc.expectedTools
        .slice(0, -1)
        .find((t) => t.name === tool)!;
      expect(source.name.split('_')[0]).not.toBe(target.name.split('_')[0]);
      const rows = query(tables[tool], source.arguments!);
      expect(rows.length).toBeGreaterThan(0);
      return rows.map((row) => {
        const text = row[field] as string;
        expect(text.trim().length).toBeGreaterThan(0);
        expect(sc.prompt).not.toContain(text);
        return text;
      });
    });
    const parsed = schemas
      .get(target.name)!
      .parse({ ...target.arguments, description: values.join(', ') });
    const dto =
      target.name === 'napne_create_request'
        ? createRequestSchema
        : createSolicitationSchema;
    expect(dto.parse(parsed)).toEqual(parsed);
  }
});

it('matches the whole fixture vocabulary and keeps the common context free of trace and oracle data', () => {
  expect(new Set(vocabulary.formats)).toEqual(
    new Set(materials.map((r) => r.accessibleFormat)),
  );
  expect(new Set(vocabulary.technologies)).toEqual(
    new Set(technologies.map((r) => r.type)),
  );
  expect(new Set(vocabulary.categories)).toEqual(
    new Set(requests.map((r) => r.category)),
  );
  const message = protocol(true).systemMessage!;
  expect(message).toContain(benchmarkReference);
  for (const name of schemas.keys()) expect(message).not.toContain(name);
  for (const scenario of all) expect(message).not.toContain(scenario.prompt);
  expect(message).not.toMatch(/\bsc-?\d+|\d{10,}|[a-f0-9]{8}-[a-f0-9]{4}-/i);
});
