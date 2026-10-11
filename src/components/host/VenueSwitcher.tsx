"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Store, ChevronDown, Search, ShieldCheck, Check, PlusCircle } from "lucide-react";

export interface SwitcherVenue {
  id: string;
  name: string;
  city: string;
}

interface VenueSwitcherProps {
  currentRestaurantId: string;
  currentRestaurantName: string;
  currentRestaurantCity?: string;
  venues: SwitcherVenue[];
  isAdmin?: boolean;
  basePath?: string;
}

export default function VenueSwitcher({
  currentRestaurantId,
  currentRestaurantName,
  currentRestaurantCity,
  venues,
  isAdmin = false,
  basePath = "/host/dashboard",
}: VenueSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredVenues = venues.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.city.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (id: string) => {
    setIsOpen(false);
    setSearch("");
    router.push(`${basePath}?restaurantId=${id}`);
    router.refresh();
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 hover:border-neutral-750 text-white text-xs font-bold transition-all shadow-sm group"
      >
        <Store className="w-3.5 h-3.5 text-tangerine-400 group-hover:scale-110 transition-transform" />
        <span className="max-w-[160px] sm:max-w-[200px] truncate">
          {currentRestaurantName}{currentRestaurantCity ? ` (${currentRestaurantCity})` : ""}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 sm:left-0 mt-2 w-72 sm:w-80 rounded-2xl bg-neutral-950 border border-neutral-800 p-2 shadow-2xl shadow-black/90 space-y-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          {/* Header & Search */}
          <div className="px-2 pt-1 pb-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 mb-2">
              <span>Switch Restaurant Floor</span>
              <span className="text-neutral-500 font-normal">{venues.length} total</span>
            </div>
            
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search venue or city..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-tangerine-500"
              />
            </div>
          </div>

          {/* Venues List */}
          <div className="max-h-60 overflow-y-auto no-scrollbar space-y-1 divide-y divide-neutral-900">
            {filteredVenues.map((v) => {
              const isSelected = v.id === currentRestaurantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelect(v.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                    isSelected
                      ? "bg-tangerine-500/10 text-tangerine-400 font-bold border border-tangerine-500/20"
                      : "text-neutral-300 hover:text-white hover:bg-neutral-900"
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-semibold text-white">{v.name}</div>
                    <div className="text-[10px] text-neutral-500">{v.city}</div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-tangerine-400 flex-shrink-0" />}
                </button>
              );
            })}

            {filteredVenues.length === 0 && (
              <div className="px-3 py-4 text-center text-xs text-neutral-500">
                No matching restaurants found.
              </div>
            )}
          </div>

            {/* Host: Register another restaurant */}
            <div className="pt-2 border-t border-neutral-850">
              <Link
                href="/host/onboarding"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-tangerine-400 hover:text-tangerine-300 hover:bg-neutral-900 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 text-tangerine-400" />
                <span>+ Register Another Restaurant</span>
              </Link>
            </div>

            {/* Admin shortcut if applicable */}
            {isAdmin && (
              <div className="pt-1 border-t border-neutral-850">
                <Link
                  href="/admin"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white hover:bg-neutral-900 transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                  <span>Return to Super Admin Panel</span>
                </Link>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
