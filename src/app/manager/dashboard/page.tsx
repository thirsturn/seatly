import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import LiveFloorMatrix, { TableWithStatus } from "@/components/host/liveFloorMatrix";
import ManagerPasswordBanner from "@/components/manager/ManagerPasswordBanner";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { 
  Store, 
  Clock, 
  Users, 
  MapPin, 
  ShieldCheck, 
  UtensilsCrossed, 
  Layers, 
  Ticket,
  CalendarDays,
  PhoneCall
} from "lucide-react";

export const dynamic = "force-dynamic";

interface ManagerDashboardProps {
  searchParams: Promise<{
    restaurantId?: string;
  }>;
}

export default async function ManagerDashboardPage({ searchParams }: ManagerDashboardProps) {
  const session = await getSession();

  // 1. Enforce Authentication & Role (Manager or Admin)
  if (!session || (session.role !== "MANAGER" && session.role !== "ADMIN") || session.status === "SUSPENDED") {
    redirect("/login?redirect=/manager/dashboard&error=manager_only");
  }

  const isAdmin = session.role === "ADMIN";
  const { restaurantId } = (await searchParams) || {};

  // 2. Fetch User to check if temporary password needs updating
  const userRecord = await prisma.user.findUnique({
    where: { id: session.id },
    select: { mustChangePassword: true, name: true, email: true },
  });

  const mustChangePassword = Boolean(userRecord?.mustChangePassword);

  // 3. Multi-tenant Scope:
  // Managers can ONLY access the single restaurant assigned to them via managerId.
  // Admins can oversight any restaurant.
  const whereClause = isAdmin
    ? (restaurantId ? { id: restaurantId } : {})
    : { managerId: session.id };

  const restaurant = await prisma.restaurant.findFirst({
    where: whereClause,
    include: {
      owner: {
        select: {
          name: true,
          email: true,
        },
      },
      zones: {
        include: {
          tables: {
            where: { isActive: true },
          },
        },
      },
      reservations: {
        orderBy: {
          startTime: "asc",
        },
        include: {
          table: {
            include: {
              zone: true,
            },
          },
        },
      },
    },
  });

  // 4. If no restaurant is assigned to this manager
  if (!restaurant) {
    return (
      <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
        <NavBar />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-16 flex flex-col items-center justify-center text-center space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-500 shadow-2xl">
            <Store className="w-10 h-10 text-amber-500" />
          </div>

          <div className="space-y-2 max-w-md">
            <h2 className="text-2xl font-black text-white tracking-tight">
              No Restaurant Assigned
            </h2>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Hello <strong className="text-white">{session.name}</strong>. You are registered as a <strong>Restaurant Manager</strong>, but no restaurant has been assigned to your account yet.
            </p>
            <p className="text-xs text-neutral-500">
              Please contact your venue owner or host to assign your email (<code className="text-neutral-400">{session.email}</code>) from their Host Dashboard.
            </p>
          </div>

          {mustChangePassword && (
            <div className="w-full max-w-xl text-left">
              <ManagerPasswordBanner initialMustChange={true} />
            </div>
          )}
        </main>
      </div>
    );
  }

  // 5. Derive table statuses for LiveFloorMatrix
  const tablesWithStatus: TableWithStatus[] = [];

  for (const zone of restaurant.zones) {
    for (const table of zone.tables) {
      // Find active reservation (CONFIRMED or SEATED)
      const activeRes = restaurant.reservations.find(
        (r) => r.tableId === table.id && (r.status === "CONFIRMED" || r.status === "SEATED")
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

  // 6. Partition reservations into Active/Upcoming and Past
  const activeReservations = restaurant.reservations.filter(
    (r) => r.status === "CONFIRMED" || r.status === "SEATED"
  );
  const completedReservations = restaurant.reservations.filter(
    (r) => r.status === "COMPLETED"
  );

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Force Password Update Banner if needed */}
        {mustChangePassword && (
          <ManagerPasswordBanner initialMustChange={true} />
        )}

        {/* Manager Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold">
                <Store className="w-3.5 h-3.5" />
                <span>Dedicated Restaurant Manager</span>
              </span>

              {isAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Admin Oversight
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {restaurant.name}
            </h1>

            <p className="text-xs text-neutral-400 flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-neutral-500" />
                {restaurant.address}, {restaurant.city}
              </span>
              <span>•</span>
              <span>Cuisine: <strong>{restaurant.cuisine}</strong></span>
              <span>•</span>
              <span>Venue Host: <strong>{restaurant.owner.name}</strong></span>
            </p>
          </div>
        </div>

        {/* Operational Floor Matrix & QR Scanner (Manager Duty 2 & 3) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <Layers className="w-5 h-5 text-tangerine-400" />
                <span>Live Table Occupancy & Seating Matrix</span>
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Scan customer QR tokens, seat booked diners, allocate walk-ins, and clear finished tables.
              </p>
            </div>
          </div>

          <LiveFloorMatrix
            restaurantId={restaurant.id}
            zones={restaurant.zones.map((z) => ({ id: z.id, name: z.name }))}
            initialTables={tablesWithStatus}
            isAdmin={isAdmin}
          />
        </section>

        {/* Reservations Registry Section (Manager Duty 1) */}
        <section className="space-y-4 pt-6 border-t border-neutral-800">
          <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-blue-400" />
                <span>Active & Upcoming Reservations</span>
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Full list of reservations booked by guests for {restaurant.name}.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-xs font-bold text-neutral-400">
              {activeReservations.length} Active
            </span>
          </div>

          {activeReservations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeReservations.map((res) => {
                const start = new Date(res.startTime);
                const timeStr = start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                const dateStr = start.toLocaleDateString([], { month: "short", day: "numeric" });

                return (
                  <div
                    key={res.id}
                    className="p-4 rounded-2xl bg-neutral-900/80 border border-neutral-800 hover:border-neutral-700 transition-all space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-neutral-800 flex items-center justify-center font-bold text-xs text-white">
                          {res.guestName.charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-white">{res.guestName}</h4>
                          <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                            <PhoneCall className="w-2.5 h-2.5" />
                            {res.guestPhone}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          res.status === "SEATED"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-850 grid grid-cols-3 gap-2 text-center text-xs">
                      <div>
                        <div className="text-[10px] text-neutral-500 uppercase font-semibold">Table</div>
                        <div className="font-bold text-white truncate">{res.table.label}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500 uppercase font-semibold">Time</div>
                        <div className="font-bold text-white">{timeStr}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500 uppercase font-semibold">Party</div>
                        <div className="font-bold text-white">{res.guestCount} Guests</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-1">
                      <span>Pass Token: <code className="text-tangerine-400 font-mono font-bold">{res.qrCodeToken}</code></span>
                      <span>{dateStr}</span>
                    </div>

                    {res.specialRequests && (
                      <p className="text-[11px] text-neutral-400 italic bg-neutral-950 p-2 rounded-lg border border-neutral-850">
                        &ldquo;{res.specialRequests}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-neutral-900/40 border border-neutral-800 text-center text-xs text-neutral-400">
              No active or upcoming reservations found for today.
            </div>
          )}
        </section>

      </main>
    </div>
  );
}
