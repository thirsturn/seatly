import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import TableZoneBuilder, { ZoneWithTables } from "@/components/host/TableZoneBuilder";
import VenueSwitcher from "@/components/host/VenueSwitcher";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Store, Layers, SlidersHorizontal, LayoutGrid, PlusCircle } from "lucide-react";

export const dynamic = "force-dynamic";

interface HostTablesPageProps {
  searchParams: Promise<{
    restaurantId?: string;
  }>;
}

export default async function HostTablesPage({ searchParams }: HostTablesPageProps) {
  const { restaurantId } = (await searchParams) || {};
  const session = await getSession();

  // 1. Enforce Authentication & Role (Strictly Host only)
  if (!session || session.role !== "HOST" || session.status === "SUSPENDED") {
    if (session?.role === "ADMIN") {
      redirect("/admin?error=table_builder_host_only");
    }
    redirect("/login?redirect=/host/tables&error=host_only");
  }

  // 2. Multi-tenant Scope: Hosts can ONLY view/edit tables of their own restaurants
  const whereClause = {
    ownerId: session.id,
    ...(restaurantId ? { id: restaurantId } : {}),
  };

  // 3. Query host restaurant with zones and tables from database
  let restaurant = await prisma.restaurant.findFirst({
    where: whereClause,
    include: {
      zones: {
        include: {
          tables: {
            orderBy: {
              label: "asc",
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  // 4. Fallback if requested restaurantId didn't match (Scoped to owner)
  if (!restaurant) {
    restaurant = await prisma.restaurant.findFirst({
      where: { ownerId: session.id },
      include: {
        zones: {
          include: {
            tables: {
              orderBy: {
                label: "asc",
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });
  }

  // 5. If host has no venues yet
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

  // 6. Fetch all host venues for switcher
  const allVenues = await prisma.restaurant.findMany({
    where: { ownerId: session.id },
    select: {
      id: true,
      name: true,
      city: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Host Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold">
              <Layers className="w-3.5 h-3.5" />
              Floor Plan & Table Builder
            </div>
            
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {restaurant.name} <span className="text-sm font-semibold text-neutral-400">({restaurant.city})</span>
              </h1>

              {/* Venue Switcher for multi-venue hosts */}
              {allVenues.length > 0 && (
                <VenueSwitcher
                  currentRestaurantId={restaurant.id}
                  currentRestaurantName={restaurant.name}
                  currentRestaurantCity={restaurant.city}
                  venues={allVenues}
                  basePath="/host/tables"
                />
              )}
            </div>

            <p className="text-xs text-neutral-400">
              Configure dining atmospheres, manage seating zones, and add custom tables with capacity limits.
            </p>
          </div>

          {/* Nav Switcher: Dashboard vs Tables */}
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-neutral-900 border border-neutral-800">
            <Link
              href={`/host/dashboard?restaurantId=${restaurant.id}`}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Live Floorboard</span>
            </Link>
            <Link
              href={`/host/tables?restaurantId=${restaurant.id}`}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-tangerine-500 text-black shadow-md shadow-tangerine-500/20"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Table Zones</span>
            </Link>
          </div>
        </div>

        {/* Interactive Zone & Table Builder Component */}
        <TableZoneBuilder
          key={restaurant.id}
          restaurantId={restaurant.id}
          initialZones={restaurant.zones as ZoneWithTables[]}
        />

      </main>
    </div>
  );
}