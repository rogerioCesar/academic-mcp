import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
  baseline,
  databases,
  readSector,
  restoreSector,
  type Connection,
} from '../benchmark/state.js';
import { assertIdentity } from '../benchmark/session.js';

it('rejects ordinary databases, unexpected roles and another cluster', () => {
  const marker = 'academic-mcp:local:v1:10000001-0000-4000-8000-000000000001';
  const identity = {
    marker,
    database: 'library_experiment',
    role: 'academic_experiment',
  };
  expect(assertIdentity(identity, 'library_experiment')).toBe(marker);
  for (const override of [
    { database: 'library' },
    { role: 'postgres' },
    { marker: null },
    { marker: marker.slice(0, -1) + '2' },
  ]) {
    expect(() =>
      assertIdentity(
        { ...identity, ...override },
        'library_experiment',
        marker,
      ),
    ).toThrow();
  }
});

it('SC02 changes a real SQL table but the next scenario sees all 154 original records', async () => {
  const pg = new PGlite();
  try {
    const connection: Connection = {
      query: (sql, params) => pg.query(sql, params),
    };
    const initial = baseline('2026-12-26T12:00:00Z');
    expect(Object.values(initial).flat()).toHaveLength(154);
    const read = async () => {
      const snapshot = {};
      for (const db of databases)
        Object.assign(snapshot, await readSector(connection, db));
      return snapshot;
    };
    for (const db of databases) {
      const path =
        'apps/' +
        db.replace('_experiment', '').replace('_', '-') +
        '/prisma/migrations';
      for (const dir of (await readdir(path))
        .filter((d) => /^\d/.test(d))
        .sort()) {
        await pg.exec(
          await readFile(path + '/' + dir + '/migration.sql', 'utf8'),
        );
      }
      await restoreSector(connection, db, initial);
    }
    expect(await read()).toEqual(initial);
    const book = initial.materiais[0];
    await pg.query(
      'UPDATE materiais SET "availableQuantity"="availableQuantity"-1 WHERE id=$1',
      [book.id],
    );
    await pg.query(
      `INSERT INTO loans (id,"userId","materialId","loanDate","dueDate","updatedAt")
      VALUES(gen_random_uuid(),'20231012005',$1,'2026-12-26 12:00','2027-02-20',now())`,
      [book.id],
    );
    const changed = await readSector(connection, 'library_experiment');
    expect(changed.loans).toHaveLength(initial.loans.length + 1);
    expect(changed.materiais[0].availableQuantity).toBe(
      Number(book.availableQuantity) - 1,
    );
    // A corrupt fixture must roll back both the deletes and the inserts.
    await expect(
      restoreSector(connection, 'library_experiment', {
        ...initial,
        loans: [...initial.loans, initial.loans[0]],
      }),
    ).rejects.toThrow();
    expect(await readSector(connection, 'library_experiment')).toEqual(changed);
    for (const db of databases) await restoreSector(connection, db, initial);
    expect(await read()).toEqual(initial);
  } finally {
    await pg.close();
  }
}, 30000);
