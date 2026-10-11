import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import Navbar from "@/components/ui/NavBar";
import VibeFilterBar from "@/components/diner/VibeFilterBar";
import VenueCard from "@/components/diner/VenueCard";
import Link from "next/link";
import { Sparkles, UtensilsCrossed } from "lucide-react";
import { AVAILABLE_VIBES, getVibeKeywords } from "@/lib/vibes";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    vibe?: string;
    q?: string;
  }>;
}

export default async function HomePage({ searchParams }: PageProps) {
  // Only accessible to guest roles or unauthenticated users
  const session = await getSession();
  if (session) {
    if (session.role === "HOST") {
      redirect("/host/dashboard");
    } else if (session.role === "ADMIN") {
      redirect("/admin");
    } else if (session.role === "MANAGER") {
      redirect("/manager/dashboard");
    }
  }

  const resolvedParams = await searchParams;
  // Strictly sanitize query inputs
  const rawVibe = typeof resolvedParams.vibe === "string" ? resolvedParams.vibe.trim().slice(0, 50).toLowerCase() : "all";
  const rawQuery = typeof resolvedParams.q === "string" ? resolvedParams.q.trim().slice(0, 100) : "";
  const vibe = rawVibe || "all";
  const query = rawQuery;

  // 1. Build dynamic Prisma filter query
  const andConditions: Prisma.RestaurantWhereInput[] = [];

  // Search by text query across name, cuisine, description, city, and vibes (case-insensitive)
  if (query) {
    andConditions.push({
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { cuisine: { contains: query, mode: "insensitive" } },
        { city: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
        { vibes: { contains: query, mode: "insensitive" } },
      ],
    });
  }

  // Filter by vibe in explicit vibes column or associated keywords (case-insensitive)
  if (vibe !== "all") {
    const keywords = getVibeKeywords(vibe);
    andConditions.push({
      OR: [
        { vibes: { contains: `"${vibe}"` } },
        { vibes: { contains: vibe, mode: "insensitive" as const } },
        ...keywords.flatMap((kw) => [
          { cuisine: { contains: kw, mode: "insensitive" as const } },
          { description: { contains: kw, mode: "insensitive" as const } },
          { zones: { some: { name: { contains: kw, mode: "insensitive" as const } } } },
        ]),
      ],
    });
  }

  const whereClause: Prisma.RestaurantWhereInput = {
    status: "APPROVED",
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  };

  // 2. Fetch approved venues with seating zones included
  type VenueWithZones = Prisma.RestaurantGetPayload<{
    include: { zones: true };
  }>;
  let venues: VenueWithZones[] = [];

  try {
    venues = await prisma.restaurant.findMany({
      where: whereClause,
      include: {
        zones: true,
      },
      orderBy: [
        { isFeatured: "desc" },
        { createdAt: "desc" },
      ],
    });
  } catch (error) {
    console.error("Database fetch error on HomePage:", error);
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      {/* Top Brand Navigation */}
      <Navbar />

      {/* Main Content Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        
        {/* Hero Section with Ambient Glow */}
        <div className="relative text-center space-y-4 pt-4 pb-2">
          {/* Subtle background glow */}
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-44 bg-blue-600/15 rounded-full blur-3xl -z-10" />
          <div className="pointer-events-none absolute top-1/2 left-1/3 -translate-x-1/2 -translate-y-1/2 w-64 h-32 bg-tangerine-500/10 rounded-full blur-3xl -z-10" />

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 text-xs font-semibold uppercase tracking-wider text-neutral-300 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-tangerine-400" />
            Curated Dining Experiences & Real-Time Tables
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white max-w-3xl mx-auto leading-tight">
            Reserve your favorite table zone in{" "}
            <span className="bg-gradient-to-r from-blue-600 via-sky-600 to-tangerine-500 dark:from-blue-400 dark:via-sky-300 dark:to-tangerine-500 bg-clip-text text-transparent">
              seconds
            </span>
          </h1>

          <p className="text-sm sm:text-base text-neutral-400 max-w-xl mx-auto leading-relaxed">
            Discover artisanal cafes, rooftop lounges, and romantic bistros. Select your exact seating area with instant scannable QR passes.
          </p>
        </div>

        {/* Vibe & Search Filter Bar */}
        <section className="pt-2">
          <VibeFilterBar />
        </section>

        {/* Venues Grid Header */}
        <div className="flex items-center justify-between border-b border-neutral-800/80 pb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white tracking-tight">
              {vibe !== "all" 
                ? `${AVAILABLE_VIBES.find((v) => v.id === vibe)?.label || vibe.charAt(0).toUpperCase() + vibe.slice(1)} Spots` 
                : "Popular Venues"}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-xs font-semibold text-neutral-400">
              {venues.length}
            </span>
          </div>

          {(query || vibe !== "all") && (
            <Link
              href="/"
              className="text-xs font-semibold text-tangerine-400 hover:underline"
            >
              Reset filters
            </Link>
          )}
        </div>

        {/* Venues Grid */}
        {venues.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {venues.map((venue) => (
              <VenueCard key={venue.id} venue={venue} />
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="py-20 text-center space-y-4 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
              <UtensilsCrossed className="w-8 h-8 text-neutral-600" />
            </div>
            <h3 className="text-lg font-bold text-white">No venues found</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">
              We couldn’t find any approved venues matching your current search or vibe filter.
            </p>
            <Link
              href="/"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 text-xs font-semibold transition-colors"
            >
              View all venues
            </Link>
          </div>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="w-full border-t border-neutral-800/80 mt-20 py-8 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-neutral-300">Seatly</span>
            <span>•</span>
            <span>TableStay Marketplace PWA</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/" className="hover:text-neutral-300 transition-colors">Diner Explore</Link>
            <Link href="/host/dashboard" className="hover:text-neutral-300 transition-colors">Host Portal</Link>
            <Link href="/admin" className="hover:text-neutral-300 transition-colors">Admin Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}