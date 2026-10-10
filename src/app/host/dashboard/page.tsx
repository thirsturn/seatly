import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import HostRestaurantsPortfolio, { RestaurantPortfolioItem } from "@/components/host/HostRestaurantsPortfolio";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { 
  Store, 
  PlusCircle, 
  ShieldCheck, 
  Ticket, 
  Users, 
  Layers, 
  Sparkles 
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HostDashboardPage() {
  const session = await getSession();

  // 1. Enforce Authentication & Role (Host or Admin only)
  if (!session || (session.role !== "HOST" && session.role !== "ADMIN") || session.status === "SUSPENDED") {
    redirect("/login?redirect=/host/dashboard&error=host_only");
  }

  const isAdmin = session.role === "ADMIN";

  // 2. Fetch all restaurants owned by this host (or all if Super Admin)
  const rawRestaurants = await (prisma.restaurant as unknown as {
    findMany: (args: unknown) => Promise<RestaurantPortfolioItem[]>;
  }).findMany({
    where: isAdmin ? {} : { ownerId: session.id },
    include: {
      manager: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          zones: true,
          tables: true,
          reservations: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const restaurants: RestaurantPortfolioItem[] = rawRestaurants || [];

  // 3. Aggregate KPIs across all host restaurants
  const totalVenues = restaurants.length;
  const totalTables = restaurants.reduce((acc, r) => acc + (r._count?.tables || 0), 0);
  const totalBookings = restaurants.reduce((acc, r) => acc + (r._count?.reservations || 0), 0);
  const assignedManagers = restaurants.filter((r) => Boolean(r.manager)).length;

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Host Header & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
                <Store className="w-3.5 h-3.5" />
                <span>Host Organization Hub</span>
              </div>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Admin Oversight Mode
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Restaurant Portfolio & Operations
            </h1>
            <p className="text-xs text-neutral-400 max-w-2xl leading-relaxed">
              Track progress across all your dining properties, register new venues, and assign dedicated Restaurant Managers to run floor matrices and QR check-ins.
            </p>
          </div>

          {/* Top Actions */}
          <div className="flex items-center gap-3">
            <Link
              href="/host/onboarding"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black shadow-md shadow-tangerine-500/20 active:scale-95 transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ Register New Restaurant</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white text-xs font-bold transition-all"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Admin Panel</span>
              </Link>
            )}
          </div>
        </div>

        {/* 1. Portfolio KPI Analytics Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800 flex flex-col justify-between">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5 truncate">
              <Store className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
              Total Venues
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalVenues}
            </div>
            <span className="text-[11px] text-neutral-500 truncate">
              Under your host ownership
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800 flex flex-col justify-between">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5 truncate">
              <Layers className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
              Total Tables
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalTables}
            </div>
            <span className="text-[11px] text-neutral-500 truncate">
              Configured seating units
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800 flex flex-col justify-between">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5 truncate">
              <Ticket className="w-3.5 h-3.5 text-tangerine-400 flex-shrink-0" />
              Gross Bookings
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalBookings}
            </div>
            <span className="text-[11px] text-neutral-500 truncate">
              Total customer passes issued
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800 flex flex-col justify-between">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5 truncate">
              <Users className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
              Managers Assigned
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {assignedManagers} <span className="text-sm font-normal text-neutral-500">/ {totalVenues}</span>
            </div>
            <span className="text-[11px] text-neutral-500 truncate">
              {assignedManagers === totalVenues ? "All venues staffed" : "Pending manager assignments"}
            </span>
          </div>
        </div>

        {/* 2. Restaurant Portfolio List & Manager Management */}
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <Store className="w-5 h-5 text-tangerine-400" />
                <span>Your Restaurant Portfolio</span>
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Assign and manage dedicated single-venue managers for each restaurant property.
              </p>
            </div>
          </div>

          <HostRestaurantsPortfolio 
            restaurants={restaurants} 
          />
        </section>

      </main>
    </div>
  );
}