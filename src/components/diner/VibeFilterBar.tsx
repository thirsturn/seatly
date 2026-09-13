"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState, useEffect, useRef, useTransition } from "react";
import { 
  Search, 
  Sparkles, 
  Laptop, 
  Wine, 
  Trees, 
  Building2, 
  Heart, 
  Coffee, 
  X,
  MapPin,
  UtensilsCrossed,
  Tag
} from "lucide-react";
import { getSearchSuggestions, SearchSuggestionsResult } from "@/app/actions/cities";

// Vibe categories corresponding to restaurant descriptions and ambiance tags
export const VIBE_CATEGORIES = [
  { id: "all", label: "All Vibes", icon: Sparkles },
  { id: "work", label: "Work-Friendly", query: "work", icon: Laptop },
  { id: "coffee", label: "Specialty Coffee", query: "coffee", icon: Coffee },
  { id: "romantic", label: "Romantic", query: "romantic", icon: Wine },
  { id: "patio", label: "Outdoor Patio", query: "patio", icon: Trees },
  { id: "rooftop", label: "Rooftop View", query: "rooftop", icon: Building2 },
  { id: "pet", label: "Pet-Friendly", query: "pet", icon: Heart },
];

export default function VibeFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const currentVibe = searchParams.get("vibe") || "all";
  const currentQuery = searchParams.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(currentQuery);
  const [suggestions, setSuggestions] = useState<SearchSuggestionsResult>({ cities: [], cuisines: [], venues: [] });
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Sync searchTerm with URL query changes
  useEffect(() => {
    setSearchTerm(currentQuery);
  }, [currentQuery]);

  // Click outside to close suggestion dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch live suggestions on query change
  useEffect(() => {
    if (!searchTerm.trim()) {
      setSuggestions({ cities: [], cuisines: [], venues: [] });
      return;
    }

    const timer = setTimeout(() => {
      getSearchSuggestions(searchTerm.trim()).then((res) => {
        setSuggestions(res);
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Helper to update query string without full page reload
  const createQueryString = useCallback(
    (name: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(name, value);
      } else {
        params.delete(name);
      }
      return params.toString();
    },
    [searchParams]
  );

  const handleVibeClick = (vibeId: string) => {
    startTransition(() => {
      const queryString = createQueryString("vibe", vibeId === "all" ? null : vibeId);
      router.push(`${pathname}?${queryString}`, { scroll: false });
    });
  };

  const applySearch = (val: string) => {
    setSearchTerm(val);
    setIsOpen(false);
    startTransition(() => {
      const queryString = createQueryString("q", val.trim() || null);
      router.push(`${pathname}?${queryString}`, { scroll: false });
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applySearch(searchTerm);
  };

  const clearSearch = () => {
    setSearchTerm("");
    setIsOpen(false);
    setSuggestions({ cities: [], cuisines: [], venues: [] });
    startTransition(() => {
      const queryString = createQueryString("q", null);
      router.push(`${pathname}?${queryString}`, { scroll: false });
    });
  };

  const hasSuggestions =
    suggestions.cities.length > 0 ||
    suggestions.cuisines.length > 0 ||
    suggestions.venues.length > 0;

  return (
    <div className="w-full space-y-4">
      {/* Search Input Bar */}
      <div ref={containerRef} className="relative max-w-2xl mx-auto">
        <form onSubmit={handleSearchSubmit}>
          <div className="relative flex items-center">
            <Search className="absolute left-4 w-4 h-4 text-neutral-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsOpen(true);
              }}
              placeholder="Search by restaurant name, cuisine (Italian, Coffee), or city..."
              className="w-full pl-11 pr-24 py-3 rounded-2xl bg-neutral-900/80 border border-neutral-800 text-neutral-100 placeholder-neutral-500 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all shadow-lg shadow-black/40"
            />
            <div className="absolute right-2.5 flex items-center gap-1.5">
              {searchTerm && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="p-1 rounded-md text-neutral-400 hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-semibold shadow-sm transition-all"
              >
                Search
              </button>
            </div>
          </div>
        </form>

        {/* Live Search Suggestions Dropdown */}
        {isOpen && searchTerm.trim() && hasSuggestions && (
          <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-neutral-950/95 backdrop-blur-xl border border-neutral-800 shadow-2xl shadow-black/80 z-50 p-2 space-y-2 animate-in fade-in zoom-in-95 duration-150">
            {/* 1. Cities & Locations */}
            {suggestions.cities.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold px-3 py-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-tangerine-400" />
                  <span>Locations / Cities</span>
                </div>
                {suggestions.cities.map((c) => (
                  <button
                    key={c.city}
                    type="button"
                    onClick={() => applySearch(c.city)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-neutral-900 text-left transition-colors group"
                  >
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-tangerine-400 flex-shrink-0" />
                      <span className="text-xs font-semibold text-neutral-200 group-hover:text-white">
                        {c.city}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-tangerine-500/10 text-tangerine-400 text-[10px] font-bold">
                      {c.count} venue{c.count > 1 ? "s" : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* 2. Venues / Restaurants */}
            {suggestions.venues.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold px-3 py-1 flex items-center gap-1 border-t border-neutral-800/60 pt-2">
                  <UtensilsCrossed className="w-3 h-3 text-blue-400" />
                  <span>Venues & Restaurants</span>
                </div>
                {suggestions.venues.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => applySearch(v.name)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-neutral-900 text-left transition-colors group"
                  >
                    <div className="flex items-center gap-2.5">
                      <UtensilsCrossed className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      <div>
                        <span className="text-xs font-semibold text-neutral-200 group-hover:text-white block">
                          {v.name}
                        </span>
                        <span className="text-[10px] text-neutral-400 block">
                          {v.cuisine} • {v.city}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* 3. Cuisines */}
            {suggestions.cuisines.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold px-3 py-1 flex items-center gap-1 border-t border-neutral-800/60 pt-2">
                  <Tag className="w-3 h-3 text-emerald-400" />
                  <span>Cuisines</span>
                </div>
                {suggestions.cuisines.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => applySearch(c)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-900 text-left transition-colors group"
                  >
                    <Tag className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span className="text-xs font-semibold text-neutral-200 group-hover:text-white">
                      {c}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Horizontal Scrollable Vibe Chips */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 no-scrollbar sm:justify-center">
        {VIBE_CATEGORIES.map((category) => {
          const Icon = category.icon;
          const isSelected = currentVibe === category.id;

          return (
            <button
              key={category.id}
              onClick={() => handleVibeClick(category.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 border ${
                isSelected
                  ? "bg-tangerine-500 text-black border-tangerine-400 shadow-lg shadow-tangerine-500/25 scale-[1.02]"
                  : "bg-neutral-900/70 hover:bg-neutral-800/80 text-neutral-300 hover:text-white border-neutral-800"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-black" : "text-neutral-400"}`} />
              <span>{category.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}