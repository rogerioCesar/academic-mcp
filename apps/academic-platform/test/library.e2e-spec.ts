import { expect, it, vi } from 'vitest';
import { libraryHarness } from './library-harness.js';

it('rejects invalid HTTP input before mutation and restores the original library after a loan', async () => {
  const reference = '2026-12-26T12:00:00Z';
  vi.stubEnv('EXPERIMENT_REFERENCE_TIME', reference);
  const api = await libraryHarness(reference);
  try {
    const before = await api.reset();
    const [book] = await (
      await fetch(api.url + '/materials?title=Clean%20Code')
    ).json();
    const post = (userId: string | number) =>
      fetch(api.url + '/loans', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          userId,
          materialId: book.id,
          dueDate: '2027-02-20',
        }),
      });
    const invalid = await post(20231012005);
    expect(invalid.status).toBe(400);
    expect(await api.snapshot()).toEqual(before);
    const valid = await post('20231012005');
    expect(valid.status).toBe(201);
    expect(await valid.json()).toMatchObject({
      materialId: book.id,
      status: 'ACTIVE',
      loanDate: new Date(reference).toISOString(),
    });
    const after = await api.snapshot();
    expect(after.loans.length).toBe(before.loans.length + 1);
    expect(
      after.materiais.find((r) => r.id === book.id)?.availableQuantity,
    ).toBe(book.availableQuantity - 1);
    expect(await api.reset()).toEqual(before);
  } finally {
    await api.close();
    vi.unstubAllEnvs();
  }
});
