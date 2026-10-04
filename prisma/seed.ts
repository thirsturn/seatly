import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Super Admin account...');

  const adminHash = await bcrypt.hash('Admin@1234', 10);

  // 1. Super Admin Account
  const admin = await prisma.user.upsert({
    where: { email: 'admin@seatly.com' },
    update: {
      passwordHash: adminHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
    create: {
      email: 'admin@seatly.com',
      name: 'Super Admin',
      passwordHash: adminHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
  console.log(`✅ Admin account ready: ${admin.email} (Admin@1234)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
