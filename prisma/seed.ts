import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Seatly database seed...');

  // Clean existing tables (order matters for FK constraints)
  await prisma.reservation.deleteMany();
  await prisma.tableItem.deleteMany();
  await prisma.tableZone.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.user.deleteMany();

  // 1. Users (Admin, Hosts, Guests)
  const admin = await prisma.user.create({
    data: {
      email: 'admin@seatly.com',
      name: 'Eleanor Vance',
      role: 'ADMIN',
      phone: '+1 (555) 019-2834',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      status: 'ACTIVE',
    },
  });

  const hostCoffee = await prisma.user.create({
    data: {
      email: 'artisan@cafe.com',
      name: 'Marcus Thorne',
      role: 'HOST',
      phone: '+1 (555) 342-9812',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      status: 'ACTIVE',
    },
  });

  const hostBistro = await prisma.user.create({
    data: {
      email: 'bistro@dining.com',
      name: 'Sofia Ricci',
      role: 'HOST',
      phone: '+1 (555) 872-4310',
      avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
      status: 'ACTIVE',
    },
  });

  const guestAlice = await prisma.user.create({
    data: {
      email: 'alice@example.com',
      name: 'Alice Cooper',
      role: 'GUEST',
      phone: '+1 (555) 234-5678',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
      status: 'ACTIVE',
    },
  });

  const guestBob = await prisma.user.create({
    data: {
      email: 'bob@example.com',
      name: 'Bob Miller',
      role: 'GUEST',
      phone: '+1 (555) 876-5432',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      status: 'ACTIVE',
    },
  });

  console.log('✅ Seeded users (Admin, 2 Hosts, 2 Guests)');

  // 2. Restaurant 1: Velvet Roast & Roastery
  const velvetRoast = await prisma.restaurant.create({
    data: {
      ownerId: hostCoffee.id,
      name: 'Velvet Roast Coffee & Bakery',
      slug: 'velvet-roast-coffee',
      description: 'Artisanal single-origin espresso bar, sourdough pastries, and quiet work-friendly booths surrounded by lush indoor greenery.',
      cuisine: 'Specialty Coffee & Bakery',
      city: 'Seattle',
      address: '412 Pike St, Downtown Seattle, WA 98101',
      photos: JSON.stringify([
        'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80',
      ]),
      openingHours: JSON.stringify([
        { day: 'Monday', open: '07:00', close: '18:00' },
        { day: 'Tuesday', open: '07:00', close: '18:00' },
        { day: 'Wednesday', open: '07:00', close: '18:00' },
        { day: 'Thursday', open: '07:00', close: '18:00' },
        { day: 'Friday', open: '07:00', close: '20:00' },
        { day: 'Saturday', open: '08:00', close: '20:00' },
        { day: 'Sunday', open: '08:00', close: '18:00' },
      ]),
      slotDurationMinutes: 60,
      status: 'APPROVED',
      isFeatured: true,
    },
  });

  const vrZoneIndoor = await prisma.tableZone.create({
    data: {
      restaurantId: velvetRoast.id,
      name: 'Indoor Greenery Lounge',
      description: 'Quiet atmosphere with natural daylight, power outlets, and comfortable leather seating.',
    },
  });

  const vrZonePatio = await prisma.tableZone.create({
    data: {
      restaurantId: velvetRoast.id,
      name: 'Sunny Garden Patio',
      description: 'Open-air courtyard with heated umbrellas and dog-friendly tables.',
    },
  });

  const vrTable1 = await prisma.tableItem.create({
    data: {
      restaurantId: velvetRoast.id,
      zoneId: vrZoneIndoor.id,
      label: 'Booth 1 (Window & Power)',
      minGuests: 1,
      maxGuests: 2,
    },
  });

  const vrTable2 = await prisma.tableItem.create({
    data: {
      restaurantId: velvetRoast.id,
      zoneId: vrZoneIndoor.id,
      label: 'Booth 2 (Co-work Pod)',
      minGuests: 2,
      maxGuests: 4,
    },
  });

  const vrTable3 = await prisma.tableItem.create({
    data: {
      restaurantId: velvetRoast.id,
      zoneId: vrZonePatio.id,
      label: 'Patio Table A (Garden View)',
      minGuests: 2,
      maxGuests: 4,
    },
  });

  const vrTable4 = await prisma.tableItem.create({
    data: {
      restaurantId: velvetRoast.id,
      zoneId: vrZonePatio.id,
      label: 'Patio Table B (Pet-Friendly)',
      minGuests: 1,
      maxGuests: 2,
    },
  });

  // 3. Restaurant 2: Trattoria Della Nonna
  const trattoria = await prisma.restaurant.create({
    data: {
      ownerId: hostBistro.id,
      name: 'Trattoria Della Nonna',
      slug: 'trattoria-della-nonna',
      description: 'Handmade fresh pasta, wood-fired Neapolitan pizza, and an extensive natural wine cellar in a warm, candlelit setting.',
      cuisine: 'Italian & Wine Bar',
      city: 'San Francisco',
      address: '680 Columbus Ave, North Beach, San Francisco, CA 94133',
      photos: JSON.stringify([
        'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1200&q=80',
      ]),
      openingHours: JSON.stringify([
        { day: 'Wednesday', open: '17:00', close: '23:00' },
        { day: 'Thursday', open: '17:00', close: '23:00' },
        { day: 'Friday', open: '17:00', close: '23:30' },
        { day: 'Saturday', open: '12:00', close: '23:30' },
        { day: 'Sunday', open: '12:00', close: '22:00' },
      ]),
      slotDurationMinutes: 90,
      status: 'APPROVED',
      isFeatured: true,
    },
  });

  const tratZoneMain = await prisma.tableZone.create({
    data: {
      restaurantId: trattoria.id,
      name: 'Main Dining Hall',
      description: 'Rustic brick walls, open kitchen view, and ambient candlelight.',
    },
  });

  const tratZoneWine = await prisma.tableZone.create({
    data: {
      restaurantId: trattoria.id,
      name: 'Cellar Booths',
      description: 'Intimate private dining nook surrounded by our curated wine collection.',
    },
  });

  const tratTable1 = await prisma.tableItem.create({
    data: {
      restaurantId: trattoria.id,
      zoneId: tratZoneMain.id,
      label: 'Table 10 (Central Hall)',
      minGuests: 2,
      maxGuests: 4,
    },
  });

  const tratTable2 = await prisma.tableItem.create({
    data: {
      restaurantId: trattoria.id,
      zoneId: tratZoneMain.id,
      label: 'Table 14 (Chef Kitchen View)',
      minGuests: 4,
      maxGuests: 6,
    },
  });

  const tratTable3 = await prisma.tableItem.create({
    data: {
      restaurantId: trattoria.id,
      zoneId: tratZoneWine.id,
      label: 'Wine Cellar Booth 1',
      minGuests: 2,
      maxGuests: 2,
    },
  });

  // 4. Restaurant 3: Lumina Rooftop & Tapas (Pending Approval)
  const lumina = await prisma.restaurant.create({
    data: {
      ownerId: hostBistro.id,
      name: 'Lumina Rooftop & Sunset Tapas',
      slug: 'lumina-rooftop-tapas',
      description: 'Panoramic skyline vistas, craft mixology cocktails, and Mediterranean-inspired shared small plates.',
      cuisine: 'Tapas & Cocktail Lounge',
      city: 'New York',
      address: '180 N 10th St, Brooklyn, NY 11211',
      photos: JSON.stringify([
        'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1578474846511-04ba529f0b88?auto=format&fit=crop&w=1200&q=80',
      ]),
      openingHours: JSON.stringify([
        { day: 'Thursday', open: '16:00', close: '01:00' },
        { day: 'Friday', open: '16:00', close: '02:00' },
        { day: 'Saturday', open: '14:00', close: '02:00' },
        { day: 'Sunday', open: '14:00', close: '00:00' },
      ]),
      slotDurationMinutes: 90,
      status: 'PENDING_APPROVAL',
      isFeatured: false,
    },
  });

  const lumZoneSky = await prisma.tableZone.create({
    data: {
      restaurantId: lumina.id,
      name: 'Skyline Perimeter Deck',
      description: 'Unobstructed sunset views over the river with firepits.',
    },
  });

  await prisma.tableItem.create({
    data: {
      restaurantId: lumina.id,
      zoneId: lumZoneSky.id,
      label: 'Rooftop Table 1 (Sunset Facing)',
      minGuests: 2,
      maxGuests: 4,
    },
  });

  // 5. Sample Reservations
  const now = new Date();
  const res1Start = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours from now
  const res1End = new Date(res1Start.getTime() + 60 * 60 * 1000);

  const res2Start = new Date(now.getTime() + 24 * 60 * 60 * 1000); // Tomorrow
  const res2End = new Date(res2Start.getTime() + 90 * 60 * 1000);

  await prisma.reservation.create({
    data: {
      restaurantId: velvetRoast.id,
      tableId: vrTable1.id,
      guestId: guestAlice.id,
      startTime: res1Start,
      endTime: res1End,
      guestCount: 2,
      status: 'CONFIRMED',
      guestName: 'Alice Cooper',
      guestPhone: '+1 (555) 234-5678',
      specialRequests: 'Quiet window seat preferred for remote interview.',
      qrCodeToken: 'SEATLY-VR-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
    },
  });

  await prisma.reservation.create({
    data: {
      restaurantId: trattoria.id,
      tableId: tratTable3.id,
      guestId: guestBob.id,
      startTime: res2Start,
      endTime: res2End,
      guestCount: 2,
      status: 'CONFIRMED',
      guestName: 'Bob Miller',
      guestPhone: '+1 (555) 876-5432',
      specialRequests: 'Anniversary celebration dinner.',
      qrCodeToken: 'SEATLY-TRAT-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
    },
  });

  console.log('✅ Seeded 3 restaurants, zones, tables, and reservations!');
  console.log('🎉 Database seeding complete.');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
