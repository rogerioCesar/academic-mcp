import { NotFoundException } from '@nestjs/common';

export async function benchmarkIdentity(prisma: {
  $queryRaw<T>(strings: TemplateStringsArray): Promise<T>;
}) {
  if (process.env.BENCHMARK_MODE !== 'isolated') throw new NotFoundException();
  const [identity] = await prisma.$queryRaw<
    { database: string; marker: string; role: string }[]
  >`
    SELECT current_database()::text AS database, current_user::text AS role,
      shobj_description(oid, 'pg_database') AS marker
    FROM pg_database WHERE datname=current_database()`;
  return { ...identity, referenceTime: process.env.EXPERIMENT_REFERENCE_TIME };
}
