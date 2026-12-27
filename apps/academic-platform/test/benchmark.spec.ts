import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildLibraryFixtures } from '../apps/library/prisma/fixtures.js';
import { buildStudentAssistanceFixtures } from '../apps/student-assistance/prisma/fixtures.js';
import { buildNapneFixtures } from '../apps/napne/prisma/fixtures.js';
import { buildNeabiFixtures } from '../apps/neabi/prisma/fixtures.js';
import { ApplicationsService } from '../apps/student-assistance/src/modules/applications/applications.service.js';
import { LoansService } from '../apps/library/src/modules/loans/loans.service.js';
import { businessNow } from '../libs/common/src/business-clock.js';

const reference = '2026-12-26T12:00:00Z';
const now = new Date(reference);
beforeEach(() => {
  vi.stubEnv('EXPERIMENT_REFERENCE_TIME', reference);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function initialData() {
  return {
    ...buildLibraryFixtures(),
    ...buildStudentAssistanceFixtures(),
    ...buildNapneFixtures(),
    ...buildNeabiFixtures(),
  };
}

it('rebuilds the same identifiers, foreign keys and business dates', () => {
  const data = initialData();
  expect(initialData()).toEqual(data);
  const ids = Object.values(data)
    .flat()
    .map((r) => r.id);
  expect(ids).toHaveLength(154);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids)
    expect(id).toMatch(/^[a-f0-9]{8}-0000-4000-8000-[0-9]{12}$/);
  for (const loan of data.loans)
    expect(data.materials.some((m) => m.id === loan.materialId)).toBe(true);
  for (const follow of data.followUps)
    expect(data.requests.some((r) => r.id === follow.requestId)).toBe(true);
  for (const request of data.requests)
    if (request.technologyId)
      expect(data.technologies.some((t) => t.id === request.technologyId)).toBe(
        true,
      );
  for (const event of data.events)
    if (event.projectId)
      expect(data.projects.some((p) => p.id === event.projectId)).toBe(true);
});

it('balances every copy and classifies outstanding loans at the reference instant', () => {
  const { materials, loans } = buildLibraryFixtures();
  const outstanding = loans.filter(
    (l) => l.status === 'ACTIVE' || l.status === 'OVERDUE',
  );
  for (const m of materials) {
    expect(m.availableQuantity).toBe(
      Number(m.totalQuantity) -
        outstanding.filter((l) => l.materialId === m.id).length,
    );
    expect(m.availableQuantity).toBeGreaterThanOrEqual(0);
  }
  for (const l of outstanding) {
    expect(l.status).toBe(new Date(l.dueDate) < now ? 'OVERDUE' : 'ACTIVE');
  }
  expect(
    loans.some(
      (l) =>
        l.materialId === materials[0].id &&
        l.userId === '20231012001' &&
        l.status === 'OVERDUE',
    ),
  ).toBe(true);
});

it('keeps scheduled events, current projects and applications inside their windows', () => {
  const { projects, events, applications, aidCalls } = initialData();
  for (const row of [...projects, ...events]) {
    expect(new Date(row.startDate) < new Date(row.endDate)).toBe(true);
    if (row.status === 'PLANNED')
      expect(new Date(row.startDate) > now).toBe(true);
    if (row.status === 'COMPLETED')
      expect(new Date(row.endDate) < now).toBe(true);
    if (row.status === 'IN_PROGRESS')
      expect(
        new Date(row.startDate) <= now && now <= new Date(row.endDate),
      ).toBe(true);
  }
  for (const c of aidCalls)
    if (c.status === 'OPEN')
      expect(c.openAt <= now && now <= c.closesAt).toBe(true);
  for (const a of applications) {
    const c = aidCalls.find((c) => c.id === a.callId)!;
    expect(
      c.openAt <= a.submittedAt &&
        a.submittedAt <= c.closesAt &&
        a.submittedAt <= now,
    ).toBe(true);
  }
});

it('uses the system clock only outside experimental mode and rejects malformed dates', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2031-02-01T10:00:00Z'));
  expect(businessNow()).toEqual(now);
  vi.stubEnv('EXPERIMENT_REFERENCE_TIME', '2026-02-30T12:00:00Z');
  expect(() => businessNow()).toThrow('EXPERIMENT_REFERENCE_TIME');
  vi.stubEnv('EXPERIMENT_REFERENCE_TIME', '');
  expect(businessNow()).toEqual(new Date());
});

it('SC02 uses the reference for loan creation, rejects expired dates and depleted stock', async () => {
  const [book] = buildLibraryFixtures().materials;
  const dto = {
    materialId: book.id!,
    userId: '20231012005',
    dueDate: '2027-02-20',
  };
  const updateMany = vi
    .fn()
    .mockResolvedValueOnce({ count: 1 })
    .mockResolvedValueOnce({ count: 0 });
  const create = vi.fn();
  const tx = {
    material: { findUnique: vi.fn().mockResolvedValue(book), updateMany },
    loan: { create },
  };
  const service = new LoansService({
    $transaction: (callback: (arg: typeof tx) => unknown) => callback(tx),
  } as never);
  await service.create(dto);
  expect(create.mock.calls[0][0].data).toEqual({
    ...dto,
    loanDate: now,
    dueDate: new Date(dto.dueDate),
  });
  expect(updateMany.mock.calls[0][0].where.availableQuantity).toEqual({
    gt: 0,
  });
  await expect(service.create(dto)).rejects.toThrow('No copies');
  await expect(
    service.create({ ...dto, dueDate: '2026-12-26' }),
  ).rejects.toThrow('future');
  expect(create).toHaveBeenCalledTimes(1);
});

it('SC10 separates the three titles, rejects prior submissions and enforces the inclusive window', async () => {
  const { applications, aidCalls } = buildStudentAssistanceFixtures();
  const studentId = '20231012004';
  const matches = aidCalls.filter((c) =>
    c.title.includes('STUDENT TRAINING AID SELECTION'),
  );
  expect(matches).toHaveLength(3);
  const current = matches.find((c) => c.title.includes('1/2027'))!;
  const old = matches.find((c) => c.title.includes('01/2026'))!;
  const prior = applications.find(
    (a) => a.studentId === studentId && a.callId === old.id,
  );
  expect(prior?.status).toBe('REJECTED');
  const create = vi.fn();
  const findFirst = vi.fn().mockResolvedValue(null);
  const findById = vi.fn().mockResolvedValue(current);
  const service = new ApplicationsService(
    { application: { findFirst, create } } as never,
    { findById } as never,
  );
  const submit = () => service.submit(current.id, { studentId });
  await submit();
  expect(create.mock.calls[0][0].data).toMatchObject({
    submittedAt: now,
    studentId,
    callId: current.id,
  });
  expect(findFirst.mock.calls[0][0].where).toEqual({
    callId: current.id,
    studentId,
    status: { notIn: ['CANCELLED'] },
  });
  findFirst.mockResolvedValueOnce(prior);
  await expect(submit()).rejects.toThrow('already');
  findById.mockResolvedValueOnce(old);
  await expect(service.submit(old.id, { studentId })).rejects.toThrow(
    'not open',
  );
  for (const date of [current.openAt, current.closesAt]) {
    vi.stubEnv(
      'EXPERIMENT_REFERENCE_TIME',
      date.toISOString().replace('.000Z', 'Z'),
    );
    await submit();
  }
  for (const date of ['2026-12-10T07:59:59Z', '2027-02-11T00:00:00Z']) {
    vi.stubEnv('EXPERIMENT_REFERENCE_TIME', date);
    await expect(submit()).rejects.toThrow('window');
  }
  expect(create).toHaveBeenCalledTimes(3);
});
