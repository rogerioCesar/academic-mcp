import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { buildNeabiFixtures } from './fixtures.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const { projects, events } = buildNeabiFixtures();
  await prisma.event.deleteMany();
  await prisma.project.deleteMany();
  await prisma.project.createMany({ data: projects });
  await prisma.event.createMany({ data: events });
}

main()
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
