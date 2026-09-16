import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding authentication demo accounts...');

  const adminHash = await bcrypt.hash('Admin@1234', 10);
  const hostHash = await bcrypt.hash('Host@1234', 10);
  const dinerHash = await bcrypt.hash('Diner@1234', 10);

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

  // 2. Restaurant Host Account
  const host = await prisma.user.upsert({
    where: { email: 'host@velvetroast.com' },
    update: {
      passwordHash: hostHash,
      role: 'HOST',
      status: 'ACTIVE',
    },
    create: {
      email: 'host@velvetroast.com',
      name: 'Elena Rostova (Host)',
      phone: '+1 (206) 555-0199',
      passwordHash: hostHash,
      role: 'HOST',
      status: 'ACTIVE',
    },
  });
  console.log(`✅ Host account ready: ${host.email} (Host@1234)`);

  // 3. Diner (Guest) Account
  const diner = await prisma.user.upsert({
    where: { email: 'diner@gmail.com' },
    update: {
      passwordHash: dinerHash,
      role: 'GUEST',
      status: 'ACTIVE',
    },
    create: {
      email: 'diner@gmail.com',
      name: 'Alex Rivera (Diner)',
      phone: '+1 (206) 555-8822',
      passwordHash: dinerHash,
      role: 'GUEST',
      status: 'ACTIVE',
    },
  });
  console.log(`✅ Diner account ready: ${diner.email} (Diner@1234)`);

  // If any restaurants exist without an owner, link them to the host
  const unowned = await prisma.restaurant.findMany({
    take: 5,
  });
  for (const r of unowned) {
    await prisma.restaurant.update({
      where: { id: r.id },
      data: { ownerId: host.id },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
