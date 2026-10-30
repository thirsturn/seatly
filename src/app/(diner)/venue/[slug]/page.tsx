import prisma from "@/lib/prisma";
import NavBar from "@/components/ui/NavBar";
import BookingFlow from "@/components/diner/BookingFlow";
import VenueDetailsTabs, {
  MenuCategoryData,
  PolicyData,
  ReviewData,
} from "@/components/diner/VenueDetailsTabs";
import { getSession } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Clock, ArrowLeft, Sparkles } from "lucide-react";
import { parseVibes, AVAILABLE_VIBES } from "@/lib/vibes";

interface VenuePageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function VenueDetailPage({ params }: VenuePageProps) {
  const { slug } = await params;
  const session = await getSession();
  const currentUser = session ? { id: session.id, name: session.name, email: session.email } : null;

  // Query venue with zones, tables, menus, policy, and reviews
  const venue = await prisma.restaurant.findUnique({
    where: { slug },
    include: {
      zones: {
        include: {
          tables: {
            where: { isActive: true },
            orderBy: { label: "asc" },
          },
        },
      },
      menuCategories: {
        include: {
          menuItems: {
            where: { isAvailable: true },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      policy: true,
      reviews: {
        include: {
          user: {
            select: { name: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!venue) {
    notFound();
  }

  // Parse photos safely
  let photos: string[] = [];
  try {
    photos = JSON.parse(venue.photos || "[]");
  } catch {
    photos = [];
  }

  const mainPhoto =
    photos[0] ||
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80";

  // Parse policy FAQs safely
  let parsedFaqs: { q: string; a: string }[] = [];
  try {
    parsedFaqs = venue.policy?.faqs ? JSON.parse(venue.policy.faqs) : [];
  } catch {
    parsedFaqs = [];
  }

  const policyData: PolicyData | null = venue.policy
    ? {
        hasParking: venue.policy.hasParking,
        parkingDetails: venue.policy.parkingDetails,
        isPetFriendly: venue.policy.isPetFriendly,
        petPolicyDetails: venue.policy.petPolicyDetails,
        corkageFeeAllowed: venue.policy.corkageFeeAllowed,
        corkageFeeDetails: venue.policy.corkageFeeDetails,
        dressCode: venue.policy.dressCode,
        faqs: parsedFaqs,
      }
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100 selection:bg-tangerine-500 selection:text-white">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Explore</span>
        </Link>

        {/* Hero Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-3xl overflow-hidden">
          <div className="md:col-span-2 relative aspect-[16/10] md:aspect-auto md:h-[420px]">
            <Image
              src={mainPhoto}
              alt={venue.name}
              fill
              priority
              className="object-cover"
            />
          </div>
          <div className="hidden md:grid grid-rows-2 gap-4 h-[420px]">
            <div className="relative overflow-hidden rounded-2xl">
              <Image
                src={photos[1] || mainPhoto}
                alt="Venue gallery photo"
                fill
                className="object-cover"
              />
            </div>
            <div className="relative overflow-hidden rounded-2xl">
              <Image
                src={photos[2] || mainPhoto}
                alt="Venue gallery photo"
                fill
                className="object-cover"
              />
            </div>
          </div>
        </div>

        {/* Venue Info & Booking Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left: Venue Bio & Interactive Tabs (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
                  {venue.cuisine}
                </span>
                {venue.isFeatured && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tangerine-500/15 border border-tangerine-500/30 text-tangerine-300 text-xs font-bold">
                    <Sparkles className="w-3 h-3 text-tangerine-400" />
                    Featured
                  </span>
                )}
                {parseVibes(venue.vibes).map((vibeId) => {
                  const vibeDef = AVAILABLE_VIBES.find((v) => v.id === vibeId);
                  if (!vibeDef) return null;
                  const Icon = vibeDef.icon;
                  return (
                    <span
                      key={vibeId}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/25 text-tangerine-300 text-xs font-semibold"
                    >
                      <Icon className="w-3 h-3 text-tangerine-400" />
                      <span>{vibeDef.label}</span>
                    </span>
                  );
                })}
              </div>

              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                {venue.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400">
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-neutral-500" />
                  <span>{venue.address}, {venue.city}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4 text-neutral-500" />
                  <span>{venue.slotDurationMinutes} min dining slots</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-800 space-y-3">
              <h2 className="text-base font-bold text-white">About the Venue</h2>
              <p className="text-sm text-neutral-300 leading-relaxed">
                {venue.description}
              </p>
            </div>

            {/* Interactive Tabs: Menu, Policies & Amenities, Reviews */}
            <VenueDetailsTabs
              restaurantId={venue.id}
              categories={venue.menuCategories as unknown as MenuCategoryData[]}
              policy={policyData}
              reviews={venue.reviews as unknown as ReviewData[]}
              currentUser={currentUser}
            />
          </div>

          {/* Right: Interactive Booking Flow Component (5 cols) */}
          <div className="lg:col-span-5 sticky top-24">
            <BookingFlow
              restaurantId={venue.id}
              restaurantSlug={venue.slug}
              zones={venue.zones}
              slotDurationMinutes={venue.slotDurationMinutes}
              openingHours={venue.openingHours}
              currentUser={currentUser}
            />
          </div>

        </div>
      </main>
    </div>
  );
}
