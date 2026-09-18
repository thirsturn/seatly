import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import QRCodePass, { ReservationData } from "@/components/diner/QRCodePass";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Ticket, Sparkles, Compass } from "lucide-react";

interface BookingsPageProps {
  searchParams: Promise<{
    id?: string;
  }>;
}

export default async function BookingsPage({ searchParams }: BookingsPageProps) {
  const { id: targetId } = await searchParams;
  const session = await getSession();

  if (!session) {
    redirect("/login?redirect=/bookings");
  }

  // Query real user reservations from database (admins can see all or targeted)
  const whereClause = session.role === "ADMIN"
    ? (targetId ? { id: targetId } : {})
    : {
        OR: [
          { guestId: session.id },
          ...(targetId ? [{ id: targetId }] : []),
        ],
      };

  const reservations = await prisma.reservation.findMany({
    where: whereClause,
    include: {
      restaurant: true,
      table: {
        include: {
          zone: true,
        },
      },
    },
    orderBy: {
      startTime: "desc",
    },
  });

  // If a specific reservation was requested (e.g. after booking redirect)
  const featuredPass = targetId
    ? reservations.find((r) => r.id === targetId)
    : reservations[0];

  const otherReservations = reservations.filter(
    (r) => r.id !== featuredPass?.id
  );

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        
        {/* Header */}
        <div className="space-y-2 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold">
            <Ticket className="w-3.5 h-3.5" />
            Digital Boarding Passes & Offline Wallet
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            My Table Passes
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-xl">
            Access your active dining tickets, present scannable QR passes for host check-in, and manage your upcoming reservations.
          </p>
        </div>

        {/* 1. Featured / Latest Pass Hero */}
        {featuredPass ? (
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
              <Sparkles className="w-3.5 h-3.5 text-tangerine-400" />
              <span>Active Digital Pass</span>
            </div>

            <QRCodePass reservation={featuredPass as unknown as ReservationData} isHero={true} />
          </section>
        ) : (
          /* Empty State when no passes exist */
          <div className="p-12 rounded-3xl bg-neutral-900/40 border border-neutral-800 text-center space-y-4 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
              <Ticket className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">No active reservations yet</h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Explore our curated dining vibes, pick an outdoor terrace or window booth, and reserve your table in seconds.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-bold shadow-md shadow-tangerine-500/20 transition-all"
            >
              <Compass className="w-4 h-4" />
              <span>Explore Restaurants</span>
            </Link>
          </div>
        )}

        {/* 2. Other Bookings List */}
        {otherReservations.length > 0 && (
          <section className="space-y-4 pt-6 border-t border-neutral-800">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Other Reservations ({otherReservations.length})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {otherReservations.map((r) => (
                <QRCodePass key={r.id} reservation={r as unknown as ReservationData} />
              ))}
            </div>
          </section>
        )}

      </main>
    </div>
  );
}