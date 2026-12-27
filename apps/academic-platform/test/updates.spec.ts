import { BadRequestException } from '@nestjs/common';
import { expect, it, vi } from 'vitest';
import { MaterialsService } from '../apps/library/src/modules/materials/materials.service.js';
import { LoansService } from '../apps/library/src/modules/loans/loans.service.js';
import { TechnologiesService } from '../apps/napne/src/modules/technologies/technologies.service.js';
import { ProjectsService } from '../apps/neabi/src/modules/projects/projects.service.js';
import { EventsService } from '../apps/neabi/src/modules/events/events.service.js';
import { AidCallsService } from '../apps/student-assistance/src/modules/aid-calls/aid-calls.service.js';
import { updateMaterialSchema } from '../apps/library/src/modules/materials/dto/update-material.dto.js';
import { updateTechnologySchema } from '../apps/napne/src/modules/technologies/dto/update-technology.dto.js';
import { updateAidCallSchema } from '../apps/student-assistance/src/modules/aid-calls/dto/update-aid-call.dto.js';
import { updateProjectSchema } from '../apps/neabi/src/modules/projects/dto/update-project.dto.js';
import { updateEventSchema } from '../apps/neabi/src/modules/events/dto/update-event.dto.js';

const id = '664d7ef1-275c-47c6-886d-415570cf6839';
const title = 'Updated title';
const startDate = new Date('2030-06-10T09:00:00Z');
const endDate = new Date('2030-06-12T10:00:00Z');
const stored = {
  id,
  title: 'Original',
  description: 'Original text',
  startDate,
  endDate,
};

function delegate(record: object) {
  return {
    findUnique: vi.fn().mockResolvedValue(record),
    create: vi.fn(),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      // Prisma skips undefined values when strictUndefinedChecks is off.
      const fields = Object.entries(data).filter(([, v]) => v !== undefined);
      return { ...record, ...Object.fromEntries(fields) };
    }),
  };
}

it('preserves non-default quantities and states on single-field updates', async () => {
  const material = {
    id,
    title: 'Original',
    category: 'Book',
    availableQuantity: 3,
    totalQuantity: 8,
  };
  const technology = {
    id,
    name: 'Reader',
    type: 'Audio',
    description: 'Device',
    quantity: 5,
    availableQuantity: 2,
    status: 'IN_USE',
  };
  const call = {
    id,
    title: 'Original',
    modality: 'Aid',
    status: 'CLOSED',
    openAt: startDate,
    closesAt: endDate,
  };
  const library = new MaterialsService({
    material: delegate(material),
  } as never);
  const napne = new TechnologiesService({
    assistiveTechnology: delegate(technology),
  } as never);
  const assistance = new AidCallsService({ aidCall: delegate(call) } as never);

  expect(
    await library.update(id, updateMaterialSchema.parse({ title })),
  ).toStrictEqual({ ...material, title });
  expect(
    await napne.update(id, updateTechnologySchema.parse({ name: title })),
  ).toStrictEqual({ ...technology, name: title });
  expect(
    await assistance.update(id, updateAidCallSchema.parse({ title })),
  ).toStrictEqual({ ...call, title });
});

it.each(['project', 'event'])(
  'checks both ends of a %s schedule and preserves omitted fields',
  async (kind) => {
    const isProject = kind === 'project';
    const record = isProject
      ? { ...stored, type: 'TEACH', status: 'IN_PROGRESS' }
      : { ...stored, projectId: id, location: 'Lab', status: 'PENDING' };
    const model = delegate(record);
    const update = (patch: object) =>
      isProject
        ? new ProjectsService({ project: model } as never).update(
            id,
            updateProjectSchema.parse(patch),
          )
        : new EventsService({ event: model } as never, {} as never).update(
            id,
            updateEventSchema.parse(patch),
          );
    const newStart = isProject ? '2030-06-11' : '2030-06-11T04:00:00-03:00';
    const tooLate = isProject ? '2030-06-12' : '2030-06-12T07:00:00-03:00';
    const tooEarly = isProject ? '2030-06-09' : '2030-06-10T11:00:00+03:00';
    await expect(update({ startDate: tooLate })).rejects.toThrow(
      BadRequestException,
    );
    await expect(update({ endDate: tooEarly })).rejects.toThrow(
      BadRequestException,
    );
    expect(model.update).not.toHaveBeenCalled();

    expect(await update({ title })).toStrictEqual({ ...record, title });
    expect(await update({ startDate: newStart })).toStrictEqual({
      ...record,
      startDate: new Date(newStart),
    });
    expect(model.update.mock.calls[0][0].data).toStrictEqual({ title });
  },
);

it('rejects equal or reversed intervals before writing a project or event', async () => {
  const model = delegate(stored);
  const projects = new ProjectsService({ project: model } as never);
  const events = new EventsService({ event: model } as never, projects);
  await expect(
    projects.create({
      title,
      description: title,
      status: 'PLANNING',
      type: 'TEACH',
      startDate: '2030-01-02',
      endDate: '2030-01-01',
    }),
  ).rejects.toThrow(BadRequestException);
  await expect(
    events.create({
      title,
      description: title,
      location: 'Lab',
      status: 'PLANNED',
      startDate: '2030-01-01T10:00:00-03:00',
      endDate: '2030-01-01T13:00:00Z',
    }),
  ).rejects.toThrow(BadRequestException);
  expect(model.create).not.toHaveBeenCalled();
});

it('prevents excess stock on creation or reducing totals, keeping zero valid', async () => {
  const material = delegate({ id, totalQuantity: 5, availableQuantity: 3 });
  const service = new MaterialsService({ material } as never);
  const body = { title, category: 'Book', totalQuantity: 3 };
  await expect(
    service.create({ ...body, availableQuantity: 4 }),
  ).rejects.toThrow(BadRequestException);
  await expect(service.update(id, { totalQuantity: 2 })).rejects.toThrow(
    BadRequestException,
  );
  expect(material.create).not.toHaveBeenCalled();
  expect(material.update).not.toHaveBeenCalled();
  await service.create({ ...body, availableQuantity: 0 });
  expect(material.create).toHaveBeenCalledWith({
    data: { ...body, availableQuantity: 0 },
  });
  await service.create(body);
  expect(material.create).toHaveBeenLastCalledWith({
    data: { ...body, availableQuantity: 3 },
  });
  expect(await service.update(id, { totalQuantity: 3 })).toMatchObject({
    availableQuantity: 3,
    totalQuantity: 3,
  });
  expect(updateMaterialSchema.safeParse({ availableQuantity: 4 }).success).toBe(
    false,
  );
});

it.each(['returnLoan', 'cancel'] as const)(
  '%s only restores a copy below the total',
  async (action) => {
    const totalQuantity = Symbol('totalQuantity');
    const tx = {
      loan: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ status: 'ACTIVE', materialId: id }),
        update: vi.fn(),
      },
      material: {
        fields: { totalQuantity },
        updateMany: vi
          .fn()
          .mockResolvedValueOnce({ count: 0 })
          .mockResolvedValueOnce({ count: 1 }),
      },
    };
    const service = new LoansService({
      $transaction: (callback: (client: typeof tx) => unknown) => callback(tx),
    } as never);
    await expect(service[action](id)).rejects.toThrow(BadRequestException);
    expect(tx.material.updateMany).toHaveBeenCalledWith({
      where: { id, availableQuantity: { lt: totalQuantity } },
      data: { availableQuantity: { increment: 1 } },
    });
    expect(tx.loan.update).not.toHaveBeenCalled();
    await service[action](id);
    expect(tx.loan.update).toHaveBeenCalledTimes(1);
  },
);
