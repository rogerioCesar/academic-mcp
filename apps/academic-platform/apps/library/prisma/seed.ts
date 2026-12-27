import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { buildLibraryFixtures } from './fixtures.js';
import dotenv from 'dotenv';

dotenv.config({
  path: 'apps/library/.env',
});

const connectionString = process.env.DATABASE_URL;

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const { materials, loans, solicitations } = buildLibraryFixtures();
  await prisma.loan.deleteMany();
  await prisma.solicitation.deleteMany();
  await prisma.material.deleteMany();

  await prisma.material.createMany({ data: materials });
  await prisma.loan.createMany({ data: loans });
  await prisma.solicitation.createMany({ data: solicitations });
  console.info('Library API seed executed successfully.');
}

main()
  .catch((error) => {
    console.error('Error executing Library API seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
