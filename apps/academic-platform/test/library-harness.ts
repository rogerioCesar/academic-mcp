import 'reflect-metadata';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { baseline } from '../benchmark/state.js';
import { MaterialsController } from '../apps/library/src/modules/materials/materials.controller.js';
import { MaterialsService } from '../apps/library/src/modules/materials/materials.service.js';
import { LoansController } from '../apps/library/src/modules/loans/loans.controller.js';
import { LoansService } from '../apps/library/src/modules/loans/loans.service.js';

// Exercise the real HTTP controllers, schemas and services. Only Prisma storage
// for the SC02 and SC01 routes is simulated. Never read a DATABASE_URL here.
export async function libraryHarness(reference: string) {
  let state = baseline(reference);
  const material = {
    findMany: async ({
      where,
    }: {
      where: {
        category?: string;
        accessibleFormat?: string;
        title?: { contains: string };
      };
    }) =>
      state.materiais.filter(
        (row) =>
          (!where.category || where.category === row.category) &&
          (!where.accessibleFormat ||
            where.accessibleFormat === row.accessibleFormat) &&
          (!where.title ||
            String(row.title)
              .toLowerCase()
              .includes(where.title.contains.toLowerCase())),
      ),
    findUnique: async ({ where }: { where: { id: string } }) =>
      state.materiais.find((row) => row.id === where.id),
    updateMany: async ({ where }: { where: { id: string } }) => {
      const row = state.materiais.find((r) => r.id === where.id);
      if (!row || Number(row.availableQuantity) < 1) return { count: 0 };
      row.availableQuantity = Number(row.availableQuantity) - 1;
      return { count: 1 };
    },
  };
  const loan = {
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row = {
        ...JSON.parse(JSON.stringify(data)),
        id: crypto.randomUUID(),
        status: 'ACTIVE',
        returnedAt: null,
      };
      state.loans.push(row);
      return {
        ...row,
        material: await material.findUnique({ where: { id: row.materialId } }),
      };
    },
  };
  const prisma = {
    material,
    $transaction: (fn: (tx: object) => unknown) => fn({ material, loan }),
  };
  // Vite/esbuild do not emit constructor metadata.
  Reflect.defineMetadata(
    'design:paramtypes',
    [MaterialsService],
    MaterialsController,
  );
  Reflect.defineMetadata('design:paramtypes', [LoansService], LoansController);
  const module = await Test.createTestingModule({
    controllers: [MaterialsController, LoansController],
    providers: [
      {
        provide: MaterialsService,
        useValue: new MaterialsService(prisma as never),
      },
      { provide: LoansService, useValue: new LoansService(prisma as never) },
    ],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  await app.listen(0, '127.0.0.1');
  return {
    url: await app.getUrl(),
    reset: async () => structuredClone((state = baseline(reference))),
    snapshot: async () => structuredClone(state),
    close: () => app.close(),
  };
}
