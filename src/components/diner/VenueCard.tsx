import Link from "next/link";
import Image from "next/image";
import { MapPin, Clock, Sparkles, Utensils } from "lucide-react";
import { parseVibes, AVAILABLE_VIBES } from "@/lib/vibes";

export interface VenueCardProps {
  venue: {
    id: string;
    name: string;
    slug: string;
    description: string;
    cuisine: string;
    city: string;
    address: string;
    photos: string; // JSON string array from Prisma
    vibes?: string; // JSON string array from Prisma
    slotDurationMinutes: number;
    isFeatured: boolean;
    zones?: Array<{
      id: string;
      name: string;
    }>;
  };
}

export default function VenueCard({ venue }: VenueCardProps) {
  // Parse photos safely from JSON string
  let parsedPhotos: string[] = [];
  try {
    parsedPhotos = JSON.parse(venue.photos || "[]");
  } catch {
    parsedPhotos = [];
  }

  // Fallback if no images are attached
  const coverPhoto =
    parsedPhotos[0] ||
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80";

  // Parse vibes safely from JSON string
  const venueVibes = parseVibes(venue.vibes);

  return (
    <div className="group relative flex flex-col rounded-3xl bg-neutral-900/60 border border-neutral-800 overflow-hidden hover:border-blue-500/40 transition-all duration-300 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-1">
      
      {/* 1. Photo Container with Aspect Ratio */}
      <Link href={`/venue/${venue.slug}`} className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-950 block">
        <Image
          src={coverPhoto}
          alt={venue.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {/* Floating Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
          {/* Cuisine Pill */}
          <span className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-white text-[11px] font-semibold tracking-wide shadow-sm">
            {venue.cuisine}
          </span>

          {/* Featured Badge */}
          {venue.isFeatured && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tangerine-500/30 backdrop-blur-md border border-tangerine-400/60 text-tangerine-300 text-[11px] font-bold shadow-sm">
              <Sparkles className="w-3 h-3 text-tangerine-300" />
              Featured
            </span>
          )}
        </div>

        {/* Floating Bottom Location on image */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-xs text-white/95 font-semibold drop-shadow-md z-10">
          <MapPin className="w-3.5 h-3.5 text-blue-400" />
          <span>{venue.city}</span>
        </div>
      </Link>

      {/* 2. Content Body */}
      <div className="flex-1 p-5 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          {/* Restaurant Title */}
          <Link href={`/venue/${venue.slug}`}>
            <h3 className="text-lg font-black text-white group-hover:text-blue-400 transition-colors tracking-tight line-clamp-1">
              {venue.name}
            </h3>
          </Link>

          {/* Bio / Description snippet */}
          <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
            {venue.description}
          </p>

          {/* Vibe Preview Chips */}
          {venueVibes.length > 0 && (
            <div className="pt-1.5 flex flex-wrap gap-1.5 items-center">
              {venueVibes.map((vibeId) => {
                const vibeDef = AVAILABLE_VIBES.find((v) => v.id === vibeId);
                if (!vibeDef) return null;
                const Icon = vibeDef.icon;
                return (
                  <span
                    key={vibeId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tangerine-500/10 border border-tangerine-500/20 text-[10px] font-semibold text-tangerine-300"
                  >
                    <Icon className="w-2.5 h-2.5 text-tangerine-400" />
                    <span>{vibeDef.label}</span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Seating Zones Preview Chips */}
          {venue.zones && venue.zones.length > 0 && (
            <div className="pt-2 flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] font-medium text-neutral-500 mr-1 flex items-center gap-1">
                <Utensils className="w-3 h-3" /> Zones:
              </span>
              {venue.zones.map((zone) => (
                <span
                  key={zone.id}
                  className="px-2 py-0.5 rounded-md bg-neutral-800/80 border border-neutral-700/60 text-[11px] text-neutral-300"
                >
                  {zone.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 3. Bottom Bar: Duration & Reserve CTA */}
        <div className="pt-4 border-t border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-medium">
            <Clock className="w-3.5 h-3.5 text-neutral-500" />
            <span>{venue.slotDurationMinutes} min slots</span>
          </div>

          <Link
            href={`/venue/${venue.slug}`}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-bold shadow-md shadow-tangerine-500/20 hover:scale-105 active:scale-95 transition-all"
          >
            <span>Reserve Table</span>
            <span className="text-sm font-black">&rarr;</span>
          </Link>
        </div>
      </div>
    </div>
  );
}