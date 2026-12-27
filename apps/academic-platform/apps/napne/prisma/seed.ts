import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { buildNapneFixtures } from './fixtures.js';
import dotenv from 'dotenv';

dotenv.config({
  path: 'apps/napne/.env',
});

const connectionString = process.env.DATABASE_URL;

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const { technologies, requests, followUps } = buildNapneFixtures();
  await prisma.followUp.deleteMany();
  await prisma.request.deleteMany();
  await prisma.assistiveTechnology.deleteMany();

  await prisma.assistiveTechnology.createMany({ data: technologies });
  await prisma.request.createMany({ data: requests });
  await prisma.followUp.createMany({ data: followUps });
}

main()
  .catch((error) => {
    console.error('Error executing NAPNE API seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
