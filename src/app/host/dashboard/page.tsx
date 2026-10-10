import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import LiveFloorMatrix, { TableWithStatus } from "@/components/host/liveFloorMatrix";
import VenueSwitcher from "@/components/host/VenueSwitcher";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Store, QrCode, ShieldCheck, PlusCircle, SlidersHorizontal, LayoutGrid } from "lucide-react";

export const dynamic = "force-dynamic";

interface HostDashboardPageProps {
  searchParams: Promise<{
    restaurantId?: string;
    slug?: string;
  }>;
}

export default async function HostDashboardPage({ searchParams }: HostDashboardPageProps) {
  const { restaurantId, slug } = (await searchParams) || {};
  const session = await getSession();

  // 1. Enforce Authentication & Role (Host or Admin only)
  if (!session || (session.role !== "HOST" && session.role !== "ADMIN") || session.status === "SUSPENDED") {
    redirect("/login?redirect=/host/dashboard&error=host_only");
  }

  const isAdmin = session.role === "ADMIN";

  // 2. Multi-tenant Scope: Hosts can ONLY query restaurants they own; Admins can view any
  const whereClause = isAdmin
    ? (restaurantId ? { id: restaurantId } : slug ? { slug } : {})
    : {
        ownerId: session.id,
        ...(restaurantId ? { id: restaurantId } : slug ? { slug } : {}),
      };

  // 3. Fetch targeted restaurant
  let restaurant = await prisma.restaurant.findFirst({
    where: whereClause,
    include: {
      zones: {
        include: {
          tables: {
            where: { isActive: true },
          },
        },
      },
      reservations: {
        where: {
          status: { in: ["CONFIRMED", "SEATED"] },
        },
        orderBy: {
          startTime: "asc",
        },
      },
    },
  });

  // 4. Fallback if specific restaurant wasn't found (Scoped to owner)
  if (!restaurant) {
    restaurant = await prisma.restaurant.findFirst({
      where: isAdmin ? {} : { ownerId: session.id },
      include: {
        zones: {
          include: {
            tables: {
              where: { isActive: true },
            },
          },
        },
        reservations: {
          where: {
            status: { in: ["CONFIRMED", "SEATED"] },
          },
          orderBy: {
            startTime: "asc",
          },
        },
      },
    });
  }

  // 5. If host has no restaurants registered yet
  if (!restaurant) {
    return (
      <div className="min-h-screen flex flex-col bg-black text-neutral-100">
        <NavBar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <Store className="w-12 h-12 text-neutral-600" />
          <h2 className="text-xl font-bold text-white">No Restaurant Found</h2>
          <p className="text-xs text-neutral-400 max-w-sm">
            You don&apos;t have any venues registered under your host account yet.
          </p>
          <Link
            href="/host/onboarding"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-bold transition-all shadow-md shadow-tangerine-500/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Onboard Your Restaurant</span>
          </Link>
        </div>
      </div>
    );
  }

  // 6. Fetch venues for switcher (Scoped to this host only, unless Admin)
  const allVenues = await prisma.restaurant.findMany({
    where: isAdmin ? {} : { ownerId: session.id },
    select: {
      id: true,
      name: true,
      city: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  // 3. Prepare table data with real-time derived status
  const tablesWithStatus: TableWithStatus[] = [];

  for (const zone of restaurant.zones) {
    for (const table of zone.tables) {
      // Check if table currently has a SEATED or CONFIRMED reservation
      const activeRes = restaurant.reservations.find(
        (r) => r.tableId === table.id
      );

      let status: "VACANT" | "RESERVED" | "SEATED" = "VACANT";

      if (activeRes) {
        if (activeRes.status === "SEATED") {
          status = "SEATED";
        } else if (activeRes.status === "CONFIRMED") {
          status = "RESERVED";
        }
      }

      tablesWithStatus.push({
        id: table.id,
        label: table.label,
        minGuests: table.minGuests,
        maxGuests: table.maxGuests,
        zoneId: zone.id,
        zoneName: zone.name,
        status,
        activeReservation: activeRes
          ? {
              id: activeRes.id,
              guestName: activeRes.guestName,
              guestCount: activeRes.guestCount,
              startTime: activeRes.startTime,
              endTime: activeRes.endTime,
              specialRequests: activeRes.specialRequests,
            }
          : undefined,
      });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Host Header & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
                <Store className="w-3.5 h-3.5" />
                Live Host Floorboard
              </div>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Admin Oversight Mode
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {restaurant.name}
              </h1>

              {/* Venue Switcher for Admins / Multi-venue hosts */}
              {allVenues.length > 0 && (
                <VenueSwitcher
                  currentRestaurantId={restaurant.id}
                  currentRestaurantName={restaurant.name}
                  venues={allVenues}
                  isAdmin={isAdmin}
                  basePath="/host/dashboard"
                />
              )}
            </div>

            <p className="text-xs text-neutral-400">
              Live table occupancy matrix, walk-in allocation, and check-in management in {restaurant.city}.
            </p>
          </div>

          {/* Action Tools & Nav Switcher */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Nav Switcher: Dashboard vs Tables */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-neutral-900 border border-neutral-800">
              <Link
                href={`/host/dashboard?restaurantId=${restaurant.id}`}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-tangerine-500 text-black shadow-md shadow-tangerine-500/20"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Live Floorboard</span>
              </Link>
              <Link
                href={`/host/tables?restaurantId=${restaurant.id}`}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Table Zones</span>
              </Link>
            </div>

            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white text-xs font-bold transition-all"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Admin Panel</span>
              </Link>
            )}
            <Link
              href="/bookings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-bold transition-all"
            >
              <QrCode className="w-4 h-4 text-tangerine-400" />
              <span>Diner Passes</span>
            </Link>
          </div>
        </div>

        {/* The Live Floor Matrix */}
        <LiveFloorMatrix
          restaurantId={restaurant.id}
          zones={restaurant.zones.map((z) => ({ id: z.id, name: z.name }))}
          initialTables={tablesWithStatus}
          isAdmin={isAdmin}
        />

      </main>
    </div>
  );
}