"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import Image from "next/image";
import Link from "next/link";
import { 
  assignRestaurantManager, 
  removeRestaurantManager 
} from "@/app/actions/host-operations";
import {
  Store,
  UserCheck,
  UserPlus,
  Mail,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Trash2,
  PlusCircle,
  SlidersHorizontal,
  Layers,
  Ticket,
  UtensilsCrossed,
} from "lucide-react";

export interface RestaurantPortfolioItem {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  city: string;
  address: string;
  photos: string;
  status: string;
  isFeatured: boolean;
  createdAt: string | Date;
  manager?: {
    id: string;
    name: string;
    email: string;
  } | null;
  _count: {
    zones: number;
    tables: number;
    reservations: number;
  };
}

interface HostRestaurantsPortfolioProps {
  restaurants: RestaurantPortfolioItem[];
}

export default function HostRestaurantsPortfolio({
  restaurants: initialRestaurants,
}: HostRestaurantsPortfolioProps) {
  const [restaurants, setRestaurants] = useState<RestaurantPortfolioItem[]>(initialRestaurants);
  const [selectedVenue, setSelectedVenue] = useState<RestaurantPortfolioItem | null>(null);
  const [managerEmail, setManagerEmail] = useState("");
  const [managerName, setManagerName] = useState("");
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    email: string;
    tempPass: string;
    restaurantName: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Open modal to assign manager
  const handleOpenAssign = (venue: RestaurantPortfolioItem) => {
    setSelectedVenue(venue);
    setManagerEmail(venue.manager?.email || "");
    setManagerName(venue.manager?.name || "");
    setErrorMsg(null);
    setSuccessInfo(null);
  };

  // Submit manager assignment
  const handleSubmitAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVenue) return;
    setErrorMsg(null);

    startTransition(async () => {
      const res = await assignRestaurantManager({
        restaurantId: selectedVenue.id,
        managerEmail,
        managerName,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Failed to assign manager.");
        toast.error(res.error || "Failed to assign manager.");
      } else {
        toast.success(`Assigned ${res.managerName || "manager"} to ${selectedVenue.name}`, "Manager Assigned 👤");
        setSuccessInfo({
          email: res.managerEmail!,
          tempPass: res.temporaryPassword!,
          restaurantName: selectedVenue.name,
        });

        // Update local state
        setRestaurants((prev) =>
          prev.map((r) =>
            r.id === selectedVenue.id
              ? {
                  ...r,
                  manager: {
                    id: "temp-id",
                    name: res.managerName || "Restaurant Manager",
                    email: res.managerEmail!,
                  },
                }
              : r
          )
        );
      }
    });
  };

  // Remove manager
  const handleRemoveManager = (venueId: string) => {
    if (!confirm("Are you sure you want to unassign the manager from this restaurant?")) {
      return;
    }

    startTransition(async () => {
      const res = await removeRestaurantManager(venueId);
      if (res.success) {
        toast.info("Manager unassigned successfully.", "Manager Removed");
        setRestaurants((prev) =>
          prev.map((r) => (r.id === venueId ? { ...r, manager: null } : r))
        );
      }
    });
  };

  const handleCopyPassword = () => {
    if (successInfo?.tempPass) {
      navigator.clipboard.writeText(successInfo.tempPass);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Venue Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {restaurants.map((venue) => {
          let parsedPhotos: string[] = [];
          try {
            parsedPhotos = JSON.parse(venue.photos || "[]");
          } catch {
            parsedPhotos = [];
          }
          const coverPhoto =
            parsedPhotos[0] ||
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80";

          return (
            <div
              key={venue.id}
              className="group rounded-3xl bg-neutral-900/80 border border-neutral-800 hover:border-neutral-700 transition-all flex flex-col overflow-hidden shadow-xl"
            >
              {/* Photo & Status Banner */}
              <div className="relative h-44 w-full bg-neutral-950 overflow-hidden">
                <Image
                  src={coverPhoto}
                  alt={venue.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />

                {/* Status Badges */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                  {venue.status === "APPROVED" ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-black text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg">
                      Live on Feed
                    </span>
                  ) : venue.status === "PENDING_APPROVAL" ? (
                    <span className="px-2.5 py-1 rounded-full bg-tangerine-500/90 text-black text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg">
                      Pending Admin Review
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-rose-500/90 text-white text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg">
                      {venue.status}
                    </span>
                  )}
                </div>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                  <div>
                    <h3 className="text-lg font-black tracking-tight drop-shadow truncate">
                      {venue.name}
                    </h3>
                    <p className="text-xs text-neutral-300 drop-shadow flex items-center gap-1.5">
                      <span>{venue.cuisine}</span>
                      <span>•</span>
                      <span>{venue.city}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Progress & Analytics Ribbon */}
              <div className="p-4 grid grid-cols-3 gap-2 border-b border-neutral-800/80 bg-neutral-950/40 text-center">
                <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800/50">
                  <div className="text-xs text-neutral-400 font-semibold flex items-center justify-center gap-1">
                    <Layers className="w-3 h-3 text-blue-400" />
                    <span>Zones</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {venue._count.zones}
                  </div>
                </div>

                <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800/50">
                  <div className="text-xs text-neutral-400 font-semibold flex items-center justify-center gap-1">
                    <Store className="w-3 h-3 text-amber-400" />
                    <span>Tables</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {venue._count.tables}
                  </div>
                </div>

                <div className="p-2 rounded-xl bg-neutral-900 border border-neutral-800/50">
                  <div className="text-xs text-neutral-400 font-semibold flex items-center justify-center gap-1">
                    <Ticket className="w-3 h-3 text-tangerine-400" />
                    <span>Bookings</span>
                  </div>
                  <div className="text-base font-black text-white mt-0.5">
                    {venue._count.reservations}
                  </div>
                </div>
              </div>

              {/* Manager Assignment Box */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div className="p-3.5 rounded-2xl bg-neutral-950/70 border border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-400 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-tangerine-400" />
                      Restaurant Manager
                    </span>
                    {venue.manager ? (
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        Assigned
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-neutral-500 bg-neutral-900 px-2 py-0.5 rounded-full border border-neutral-800">
                        Unassigned
                      </span>
                    )}
                  </div>

                  {venue.manager ? (
                    <div className="space-y-1 pt-1">
                      <div className="text-sm font-bold text-white truncate">
                        {venue.manager.name}
                      </div>
                      <div className="text-xs text-neutral-400 flex items-center gap-1.5 truncate">
                        <Mail className="w-3 h-3 text-neutral-500 flex-shrink-0" />
                        <span className="truncate">{venue.manager.email}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500 pt-1">
                      No manager assigned. Assign one to manage reservations and QR check-ins.
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenAssign(venue)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md shadow-tangerine-500/15"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{venue.manager ? "Change Manager" : "Assign Manager"}</span>
                  </button>

                  {venue.manager && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRemoveManager(venue.id)}
                      className="p-2.5 rounded-xl bg-neutral-900 hover:bg-rose-500/10 text-neutral-400 hover:text-rose-400 border border-neutral-800 hover:border-rose-500/30 transition-colors"
                      title="Unassign manager"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <Link
                    href={`/host/tables?restaurantId=${venue.id}`}
                    className="p-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 hover:border-neutral-700 transition-colors"
                    title="Configure Tables & Zones"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </Link>

                  <Link
                    href={`/host/menu?restaurantId=${venue.id}`}
                    className="p-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 hover:border-neutral-700 transition-colors"
                    title="Manage Menu & Policies" >
                    <UtensilsCrossed className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {restaurants.length === 0 && (
        <div className="py-20 text-center space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
            <Store className="w-8 h-8 text-neutral-600" />
          </div>
          <h3 className="text-lg font-bold text-white">No Restaurants Added Yet</h3>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Register your first dining venue to start assigning managers and accepting table bookings.
          </p>
          <Link
            href="/host/onboarding"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-tangerine-500 hover:bg-tangerine-400 text-black text-xs font-bold transition-all shadow-md shadow-tangerine-500/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Onboard Restaurant</span>
          </Link>
        </div>
      )}

      {/* Assign Manager Modal */}
      {selectedVenue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-neutral-950 border border-neutral-800 p-6 space-y-6 shadow-2xl">
            {/* Header */}
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tangerine-500/10 border border-tangerine-500/30 text-tangerine-400 text-xs font-bold">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Single-Venue Manager</span>
              </div>
              <h3 className="text-lg font-black text-white tracking-tight">
                Assign Manager for {selectedVenue.name}
              </h3>
              <p className="text-xs text-neutral-400">
                The manager will receive an email with a temporary password to log in and control this restaurant.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Success State (Temporary Password Revealed) */}
            {successInfo ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Manager Assigned & Invitation Dispatched!</span>
                  </div>
                  <p className="text-xs text-neutral-300">
                    An email has been sent to <strong>{successInfo.email}</strong> with their login link and credentials.
                  </p>

                  <div className="p-3 rounded-xl bg-black border border-neutral-800 space-y-1">
                    <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                      Temporary Password:
                    </div>
                    <div className="flex items-center justify-between">
                      <code className="text-base font-mono font-black text-tangerine-400">
                        {successInfo.tempPass}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyPassword}
                        className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs flex items-center gap-1 border border-neutral-700 transition-colors"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400 text-[10px]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="text-[10px]">Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedVenue(null)}
                  className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold border border-neutral-700 transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              /* Assignment Form */
              <form onSubmit={handleSubmitAssign} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300">
                    Manager Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={managerEmail}
                    onChange={(e) => setManagerEmail(e.target.value)}
                    placeholder="manager@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500 placeholder-neutral-500"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Must be unique. A manager can only be assigned to one restaurant.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300">
                    Manager Full Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    placeholder="e.g. Ruwan Silva"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-tangerine-500 placeholder-neutral-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedVenue(null)}
                    className="flex-1 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white text-xs font-semibold transition-colors border border-neutral-800"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 text-black text-xs font-black shadow-md shadow-tangerine-500/20 transition-all disabled:opacity-50"
                  >
                    {isPending ? "Assigning & Sending Email..." : "Assign & Send Password"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
