import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { buildStudentAssistanceFixtures } from './fixtures.js';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const { aidCalls, applications } = buildStudentAssistanceFixtures();
  await prisma.application.deleteMany();
  await prisma.aidCall.deleteMany();
  await prisma.aidCall.createMany({ data: aidCalls });
  await prisma.application.createMany({ data: applications });
}

main()
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
