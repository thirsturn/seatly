"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { 
  Search, 
  Sparkles, 
  Laptop, 
  Wine, 
  Trees, 
  Building2, 
  Heart, 
  Coffee, 
  X 
} from "lucide-react";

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
  const [isPending, startTransition] = useTransition();

  const currentVibe = searchParams.get("vibe") || "all";
  const currentQuery = searchParams.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(currentQuery);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(() => {
      const queryString = createQueryString("q", searchTerm.trim() || null);
      router.push(`${pathname}?${queryString}`, { scroll: false });
    });
  };

  const clearSearch = () => {
    setSearchTerm("");
    startTransition(() => {
      const queryString = createQueryString("q", null);
      router.push(`${pathname}?${queryString}`, { scroll: false });
    });
  };

  return (
    <div className="w-full space-y-4">
      {/* Search Input Bar */}
      <form onSubmit={handleSearchSubmit} className="relative max-w-2xl mx-auto">
        <div className="relative flex items-center">
          <Search className="absolute left-4 w-4 h-4 text-neutral-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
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