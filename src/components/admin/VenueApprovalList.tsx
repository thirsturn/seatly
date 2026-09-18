"use client";

import { useState, useTransition } from "react";
import { updateVenueStatus, toggleVenueFeatured } from "@/app/actions/admin-operations";
import Image from "next/image";
import Link from "next/link";
import { 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  MapPin, 
  Layers,
  Search,
  ExternalLink
} from "lucide-react";

export interface AdminVenue {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  city: string;
  photos: string;
  status: string;
  isFeatured: boolean;
  createdAt: string | Date;
  owner: {
    name: string;
    email: string;
  };
  zones: Array<{
    id: string;
    name: string;
    tables: Array<{ id: string }>;
  }>;
}

interface VenueApprovalListProps {
  initialVenues: AdminVenue[];
}

export default function VenueApprovalList({ initialVenues }: VenueApprovalListProps) {
  const [venues, setVenues] = useState<AdminVenue[]>(initialVenues);
  const [filter, setFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filteredVenues = venues.filter((v) => {
    const matchesFilter = filter === "ALL" || v.status === filter;
    if (!matchesFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      v.name.toLowerCase().includes(q) ||
      v.city.toLowerCase().includes(q) ||
      v.cuisine.toLowerCase().includes(q) ||
      v.owner.name.toLowerCase().includes(q) ||
      v.owner.email.toLowerCase().includes(q)
    );
  });

  // Status update handler
  const handleStatusChange = (
    venueId: string,
    newStatus: "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "SUSPENDED"
  ) => {
    startTransition(async () => {
      const res = await updateVenueStatus(venueId, newStatus);
      if (res.success) {
        setVenues((prev) =>
          prev.map((v) => (v.id === venueId ? { ...v, status: newStatus } : v))
        );
      }
    });
  };

  // Featured toggle handler
  const handleToggleFeatured = (venueId: string, currentFeatured: boolean) => {
    startTransition(async () => {
      const res = await toggleVenueFeatured(venueId, !currentFeatured);
      if (res.success) {
        setVenues((prev) =>
          prev.map((v) => (v.id === venueId ? { ...v, isFeatured: !currentFeatured } : v))
        );
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by venue name, city, cuisine, or owner..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500 placeholder-neutral-500"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "ALL", label: `All (${venues.length})` },
            { id: "PENDING_APPROVAL", label: `Pending (${venues.filter((v) => v.status === "PENDING_APPROVAL").length})` },
            { id: "APPROVED", label: `Approved (${venues.filter((v) => v.status === "APPROVED").length})` },
            { id: "REJECTED", label: `Rejected (${venues.filter((v) => v.status === "REJECTED").length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border whitespace-nowrap flex-shrink-0 ${
                filter === tab.id
                  ? "bg-tangerine-500 text-black border-tangerine-400 shadow-sm"
                  : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Venues Moderation Cards Grid */}
      <div className="space-y-4">
        {filteredVenues.map((venue) => {
          let parsedPhotos: string[] = [];
          try {
            parsedPhotos = JSON.parse(venue.photos || "[]");
          } catch {
            parsedPhotos = [];
          }

          const coverPhoto =
            parsedPhotos[0] ||
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80";

          const totalTables = venue.zones.reduce((acc, z) => acc + z.tables.length, 0);

          return (
            <div
              key={venue.id}
              className="p-4 sm:p-5 rounded-3xl bg-neutral-950/80 border border-neutral-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5 shadow-xl hover:border-neutral-700 transition-all"
            >
              {/* Left: Thumbnail & Details */}
              <div className="flex items-start gap-3.5 sm:gap-4">
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-neutral-900 flex-shrink-0 border border-neutral-800">
                  <Image
                    src={coverPhoto}
                    alt={venue.name}
                    fill
                    className="object-cover"
                  />
                </div>

                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm sm:text-base font-black text-white truncate">{venue.name}</h4>
                    
                    {/* Status Badge */}
                    {venue.status === "APPROVED" && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                        Approved
                      </span>
                    )}
                    {venue.status === "PENDING_APPROVAL" && (
                      <span className="px-2 py-0.5 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-[10px] font-bold">
                        Pending Review
                      </span>
                    )}
                    {venue.status === "REJECTED" && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-bold">
                        Rejected
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-neutral-400 flex items-center gap-2">
                    <span>{venue.cuisine}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-neutral-500" />
                      {venue.city}
                    </span>
                  </p>

                  <div className="text-[11px] text-neutral-500 flex items-center gap-3 pt-0.5">
                    <span>Owner: <strong className="text-neutral-300">{venue.owner.name}</strong></span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3 text-blue-400" />
                      {venue.zones.length} zones, {totalTables} tables
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Moderation Action Buttons */}
              <div className="flex items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-neutral-800 flex-wrap">
                {/* View Floorboard Button */}
                <Link
                  href={`/host/dashboard?restaurantId=${venue.id}`}
                  className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                  title="Open live floorboard for this restaurant"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                  <span>Floorboard</span>
                </Link>

                {/* Toggle Featured Button */}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleFeatured(venue.id, venue.isFeatured)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                    venue.isFeatured
                      ? "bg-tangerine-500/20 border-tangerine-500/40 text-tangerine-300 shadow-sm"
                      : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
                  }`}
                  title="Feature on Explore Home"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${venue.isFeatured ? "text-tangerine-400 fill-tangerine-400" : ""}`} />
                  <span>{venue.isFeatured ? "Featured" : "Feature"}</span>
                </button>

                {/* Approve Button */}
                {venue.status !== "APPROVED" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusChange(venue.id, "APPROVED")}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve & Publish</span>
                  </button>
                )}

                {/* Reject Button */}
                {venue.status !== "REJECTED" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatusChange(venue.id, "REJECTED")}
                    className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-rose-500/10 border border-neutral-800 hover:border-rose-500/30 text-neutral-400 hover:text-rose-400 text-xs font-semibold transition-all disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredVenues.length === 0 && (
          <div className="p-8 rounded-3xl bg-neutral-900/30 border border-neutral-800 text-center text-xs text-neutral-400">
            No venues found under this filter.
          </div>
        )}
      </div>
    </div>
  );
}