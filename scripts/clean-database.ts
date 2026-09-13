import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Clearing all mock data from database...");

  // Delete in reverse order of foreign key dependencies
  const deletedReservations = await prisma.reservation.deleteMany();
  console.log(`Deleted ${deletedReservations.count} reservations.`);

  const deletedTableItems = await prisma.tableItem.deleteMany();
  console.log(`Deleted ${deletedTableItems.count} table items.`);

  const deletedTableZones = await prisma.tableZone.deleteMany();
  console.log(`Deleted ${deletedTableZones.count} table zones.`);

  const deletedRestaurants = await prisma.restaurant.deleteMany();
  console.log(`Deleted ${deletedRestaurants.count} restaurants.`);

  const deletedUsers = await prisma.user.deleteMany();
  console.log(`Deleted ${deletedUsers.count} users.`);

  console.log("✨ All mock data successfully removed! Database is completely empty and clean.");
}

main()
  .catch((e) => {
    console.error("Error clearing database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
