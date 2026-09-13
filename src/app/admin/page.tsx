import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import VenueApprovalList, { AdminVenue } from "@/components/admin/VenueApprovalList";
import UserDirectoryList, { AdminUser } from "@/components/admin/UserDirectoryList";
import { 
  ShieldCheck, 
  Store, 
  Users, 
  Ticket, 
  CheckCircle2 
} from "lucide-react";

export default async function AdminDashboardPage() {
  // 1. Fetch All Marketplace Analytics in Parallel
  const [
    totalVenuesCount,
    pendingVenuesCount,
    totalUsersCount,
    totalReservationsCount,
    allVenues,
    allUsers,
  ] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurant.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.user.count(),
    prisma.reservation.count(),
    prisma.restaurant.findMany({
      include: {
        owner: true,
        zones: {
          include: {
            tables: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      include: {
        _count: {
          select: {
            reservations: true,
            restaurants: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              Super Admin Control Center
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Platform Governance & Metrics
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Review cafe & restaurant registrations, audit user roles, and monitor marketplace velocity.
            </p>
          </div>
        </div>

        {/* 1. KPI Metrics Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-blue-400" />
              Total Venues
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalVenuesCount}
            </div>
            <span className="text-[11px] text-neutral-500">
              {pendingVenuesCount > 0 ? (
                <span className="text-tangerine-400 font-bold">{pendingVenuesCount} pending approval</span>
              ) : (
                "All venues reviewed"
              )}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-tangerine-400" />
              Gross Bookings
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalReservationsCount}
            </div>
            <span className="text-[11px] text-neutral-500">Total table passes issued</span>
          </div>

          <div className="p-5 rounded-2xl bg-neutral-900/80 border border-neutral-800">
            <span className="text-xs font-semibold text-neutral-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-purple-400" />
              Registered Users
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {totalUsersCount}
            </div>
            <span className="text-[11px] text-neutral-500">Guests, Hosts, & Admins</span>
          </div>

          <div className="p-5 rounded-2xl bg-neutral-900/80 border border-emerald-500/20 shadow-lg shadow-emerald-500/5">
            <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Platform Status
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              Operational
            </div>
            <span className="text-[11px] text-neutral-500">All systems active</span>
          </div>
        </div>

        {/* 2. Venue Approval & Moderation Queue Section */}
        <section className="space-y-4 pt-4">
          <div className="border-b border-neutral-800/80 pb-3">
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <Store className="w-5 h-5 text-tangerine-400" />
              <span>Venue Approval & Moderation Queue</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Inspect newly submitted cafes and restaurants before they appear live on the public feed.
            </p>
          </div>

          <VenueApprovalList initialVenues={allVenues as unknown as AdminVenue[]} />
        </section>

        {/* 3. User & Host Governance Directory Section */}
        <section className="space-y-4 pt-8 border-t border-neutral-800">
          <div className="border-b border-neutral-800/80 pb-3">
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-400" />
              <span>User & Host Governance</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Manage user roles, inspect booking volumes, and enforce account suspensions.
            </p>
          </div>

          <UserDirectoryList initialUsers={allUsers as unknown as AdminUser[]} />
        </section>

      </main>
    </div>
  );
}