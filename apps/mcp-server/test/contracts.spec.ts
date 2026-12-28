import 'reflect-metadata';
import { afterEach, expect, it, vi } from 'vitest';
import { z, type ZodType } from 'zod';
import { ProjectsTools } from '../src/modules/neabi/tools/projects.tools.js';
import { EventsTools } from '../src/modules/neabi/tools/events.tools.js';
import { MaterialsTools } from '../src/modules/library/tools/materials.tools.js';
import { TechnologiesTools } from '../src/modules/napne/tools/technologies.tools.js';
import { AidCallsTools } from '../src/modules/student-assistance/tools/aid-calls.tools.js';
import { LoansTools } from '../src/modules/library/tools/loans.tools.js';
import { getLibraryToolDescription } from '../src/modules/library/tools/descriptions.js';
import { getAssistanceToolDescription } from '../src/modules/student-assistance/tools/descriptions.js';
import { getNeabiToolDescription } from '../src/modules/neabi/tools/descriptions.js';
import { NeabiApiClient } from '../src/modules/neabi/neabi.client.js';
import { EventStatus } from '../src/modules/neabi/types/event.types.js';
import { ProjectType } from '../src/modules/neabi/types/project.types.js';
import { createProjectSchema } from '../../academic-platform/apps/neabi/src/modules/projects/dto/create-project.dto.js';
import { createEventSchema } from '../../academic-platform/apps/neabi/src/modules/events/dto/create-event.dto.js';
import { createMaterialSchema } from '../../academic-platform/apps/library/src/modules/materials/dto/create-material.dto.js';
import { createLoanSchema } from '../../academic-platform/apps/library/src/modules/loans/dto/create-loan.dto.js';
import { createAidCallSchema } from '../../academic-platform/apps/student-assistance/src/modules/aid-calls/dto/create-aid-call.dto.js';
import { createTechnologySchema } from '../../academic-platform/apps/napne/src/modules/technologies/dto/create-technology.dto.js';
import { updateProjectSchema } from '../../academic-platform/apps/neabi/src/modules/projects/dto/update-project.dto.js';
import { updateEventSchema } from '../../academic-platform/apps/neabi/src/modules/events/dto/update-event.dto.js';
import { updateMaterialSchema } from '../../academic-platform/apps/library/src/modules/materials/dto/update-material.dto.js';
import { updateTechnologySchema } from '../../academic-platform/apps/napne/src/modules/technologies/dto/update-technology.dto.js';
import { updateAidCallSchema } from '../../academic-platform/apps/student-assistance/src/modules/aid-calls/dto/update-aid-call.dto.js';
import * as api from '../../academic-platform/apps/neabi/src/generated/prisma/enums.js';

const id = '664d7ef1-275c-47c6-886d-415570cf6839';
const title = 'Updated title';
const day = '2030-06-10';
const next = '2030-06-11';
const instant = day + 'T09:00:00-03:00';
const project = {
  title,
  description: title,
  type: 'TEACH',
  startDate: day,
  endDate: next,
};
const event = {
  title,
  description: title,
  location: 'Lab',
  startDate: instant,
  endDate: day + 'T13:00:00Z',
};

// Read the actual decorated tool contract, including fields added at registration.
function input(method: Function): ZodType<Record<string, unknown>> {
  return Reflect.getOwnMetadata('nestjs:mcp:primitive', method).options
    .inputSchema;
}

afterEach(() => vi.unstubAllEnvs());

it.each(['concise', 'moderate', 'detailed', 'coordinated'])(
  'retains the %s treatment for all corrected descriptions',
  (mode) => {
    vi.stubEnv('DESCRIPTION_TYPE', mode);
    const descriptions = [
      getLibraryToolDescription('library_create_loan'),
      getAssistanceToolDescription('assistance_create_aid_call'),
      getAssistanceToolDescription('assistance_update_aid_call'),
      ...['project', 'event'].flatMap((resource) =>
        ['list', 'get', 'create', 'update'].map((action) =>
          getNeabiToolDescription(
            `neabi_${action}_${resource}${action === 'list' ? 's' : ''}`,
          ),
        ),
      ),
    ];
    for (const text of descriptions) expect(text.trim()).not.toBe('');
  },
);

it('documents date-only inputs and keeps timezone information for events', () => {
  vi.stubEnv('DESCRIPTION_TYPE', 'detailed');
  for (const text of [
    getLibraryToolDescription('library_create_loan'),
    ...['create', 'update'].flatMap((action) => [
      getNeabiToolDescription('neabi_' + action + '_project'),
      getAssistanceToolDescription('assistance_' + action + '_aid_call'),
    ]),
  ]) {
    expect(text).toContain('YYYY-MM-DD');
    expect(text).not.toMatch(/datetime|timezone|date and time/i);
  }
  for (const action of ['list', 'get', 'create', 'update']) {
    const suffix = action === 'list' ? 's' : '';
    const projects = getNeabiToolDescription(
      'neabi_' + action + '_project' + suffix,
    );
    const events = getNeabiToolDescription(
      'neabi_' + action + '_event' + suffix,
    );
    expect(projects).toMatch(/\bTEACH\b/);
    expect(projects).not.toContain('TEACHING');
    expect(events).toContain('PENDING');
    if (['create', 'update'].includes(action))
      expect(events).toContain('timezone offset');
  }
});

it('matches the complete NEABI enums and accepts their filter values', () => {
  expect(ProjectType).toEqual(api.ProjectType);
  expect(EventStatus).toEqual(api.EventStatus);
  const projects = input(ProjectsTools.prototype.listProjects);
  expect(projects.safeParse({ type: 'TEACH' }).success).toBe(true);
  expect(projects.safeParse({ type: 'TEACHING' }).success).toBe(false);
  expect(
    input(EventsTools.prototype.listEvents).safeParse({ status: 'PENDING' })
      .success,
  ).toBe(true);
});

it.each([
  [
    LoansTools.prototype.createLoan,
    createLoanSchema,
    { userId: '123', materialId: id, dueDate: day },
    { dueDate: instant },
  ],
  [
    ProjectsTools.prototype.createProject,
    createProjectSchema,
    project,
    { startDate: instant },
  ],
  [
    EventsTools.prototype.createEvent,
    createEventSchema,
    { ...event, status: 'PENDING' },
    { startDate: day },
  ],
  [
    AidCallsTools.prototype.createAidCall,
    createAidCallSchema,
    { title, modality: 'Aid', openAt: day, closesAt: next },
    { openAt: instant },
  ],
  [
    MaterialsTools.prototype.createMaterial,
    createMaterialSchema,
    { title, category: 'Book' },
    { availableQuantity: 2 },
  ],
  [
    TechnologiesTools.prototype.createTechnology,
    createTechnologySchema,
    { name: title, type: 'Reader', description: title },
    { quantity: 0 },
  ],
] as const)(
  '%s agrees with the REST creation contract',
  (method, rest, body, invalid) => {
    const tool = input(method);
    expect(tool.parse(body)).toEqual(rest.parse(body));
    for (const schema of [tool, rest])
      expect(schema.safeParse({ ...body, ...invalid }).success).toBe(false);
  },
);

it.each([
  [ProjectsTools.prototype.updateProject, updateProjectSchema, { title }],
  [EventsTools.prototype.updateEvent, updateEventSchema, { title }],
  [MaterialsTools.prototype.updateMaterial, updateMaterialSchema, { title }],
  [AidCallsTools.prototype.updateAidCall, updateAidCallSchema, { title }],
  [
    TechnologiesTools.prototype.updateTechnology,
    updateTechnologySchema,
    { name: title },
  ],
] as const)(
  '%s only forwards the supplied PATCH field',
  (method, rest, body) => {
    const published = z.toJSONSchema(input(method), { io: 'input' });
    expect(published.required).toStrictEqual(['id']);
    expect(published.properties?.id).toMatchObject({ format: 'uuid' });
    for (const field of Object.values(published.properties ?? {})) {
      expect(field).not.toHaveProperty('default');
    }
    const { id: key, ...patch } = input(method).parse({ id, ...body });
    expect(key).toBe(id);
    expect(patch).toStrictEqual(body);
    expect(rest.parse(patch)).toStrictEqual(body);
    expect(rest.parse({})).toStrictEqual({});
  },
);

it('requires a valid UUID and routes it separately from the REST body', async () => {
  const schema = input(ProjectsTools.prototype.updateProject);
  expect(schema.safeParse({ title }).success).toBe(false);
  expect(schema.safeParse({ id: 'invalid', title }).success).toBe(false);
  const http = { patch: vi.fn().mockResolvedValue({ data: { id, title } }) };
  const tools = new ProjectsTools(new NeabiApiClient(http as never));
  await tools.updateProject(
    schema.parse({ id, title }) as { id: string; title: string },
  );
  expect(http.patch).toHaveBeenCalledWith('/projects/:id', {
    params: { id },
    json: { title },
  });
});

it.each([
  [ProjectsTools.prototype.updateProject, updateProjectSchema, day, day],
  [
    EventsTools.prototype.updateEvent,
    updateEventSchema,
    instant,
    day + 'T11:00:00Z',
  ],
] as const)(
  '%s preserves date validation when adding the UUID',
  (method, rest, startDate, endDate) => {
    const bad = { startDate, endDate };
    expect(input(method).safeParse({ id, ...bad }).success).toBe(false);
    expect(rest.safeParse(bad).success).toBe(false);
    expect(input(method).parse({ id, startDate })).toStrictEqual({
      id,
      startDate,
    });
  },
);

it('retains the original defaults on creation only', () => {
  expect(
    input(ProjectsTools.prototype.createProject).parse(project).status,
  ).toBe('PLANNING');
  expect(input(EventsTools.prototype.createEvent).parse(event).status).toBe(
    'PLANNED',
  );
  expect(
    input(AidCallsTools.prototype.createAidCall).parse({
      title,
      modality: 'Aid',
      openAt: day,
      closesAt: next,
    }).status,
  ).toBe('OPEN');
  expect(
    input(MaterialsTools.prototype.createMaterial).parse({
      title,
      category: 'Book',
    }).totalQuantity,
  ).toBe(1);
  expect(
    input(TechnologiesTools.prototype.createTechnology).parse({
      name: title,
      type: 'Reader',
      description: title,
    }),
  ).toMatchObject({ quantity: 1, status: 'AVAILABLE' });
});

it('rejects reversed creation dates on both sides, comparing event instants across offsets', () => {
  const invalidProject = { ...project, endDate: day };
  const invalidEvent = { ...event, endDate: day + 'T11:00:00Z' };
  for (const schema of [
    input(ProjectsTools.prototype.createProject),
    createProjectSchema,
  ]) {
    expect(schema.safeParse(invalidProject).success).toBe(false);
  }
  for (const schema of [
    input(EventsTools.prototype.createEvent),
    createEventSchema,
  ]) {
    expect(schema.safeParse(invalidEvent).success).toBe(false);
  }
});
