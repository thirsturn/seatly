"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { 
  MapPin, 
  Loader2, 
  Crosshair, 
  Search, 
  X, 
  Building2, 
  Check, 
  Sparkles,
  ChevronDown 
} from "lucide-react";
import { getAvailableCities, CityVenueCount } from "@/app/actions/cities";

interface LocationBadgeProps {
  className?: string;
  isMobile?: boolean;
}

interface LocationSuggestion {
  id: string;
  primary: string;
  secondary: string;
  isVenueCity?: boolean;
  venueCount?: number;
}

export default function LocationBadge({ className = "", isMobile = false }: LocationBadgeProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [location, setLocation] = useState<string>("Locating...");
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [availableCities, setAvailableCities] = useState<CityVenueCount[]>([]);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // 1. Load initial location & available cities
  useEffect(() => {
    try {
      const saved = localStorage.getItem("seatly_user_location");
      if (saved) {
        const cleaned = saved.replace(/,\s*\d+\s*venue.*$/i, "").trim();
        setLocation(cleaned || saved);
      } else {
        detectLocation(false);
      }
    } catch {
      detectLocation(false);
    }

    getAvailableCities().then((cities) => {
      setAvailableCities(cities);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      // Focus input when opened
      setTimeout(() => inputRef.current?.focus(), 50);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // 3. Location detection via GPS or IP
  const detectLocation = async (promptGps = true) => {
    setIsLocating(true);

    const tryReverseGeocode = async (lat?: number, lon?: number) => {
      try {
        const url =
          lat !== undefined && lon !== undefined
            ? `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
            : "https://api.bigdatacloud.net/data/reverse-geocode-client";

        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const city =
            data.city ||
            data.locality ||
            data.principalSubdivision ||
            data.countryName;

          const regionOrCountry =
            data.principalSubdivisionCode?.split("-")[1] ||
            data.countryCode ||
            "";

          if (city) {
            const formatted = regionOrCountry ? `${city}, ${regionOrCountry}` : city;
            updateLocation(formatted);
            return true;
          }
        }
      } catch (err) {
        console.warn("Reverse geocode fetch failed:", err);
      }
      return false;
    };

    if (promptGps && typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const success = await tryReverseGeocode(
            position.coords.latitude,
            position.coords.longitude
          );
          if (!success) fallbackTimezone();
          setIsLocating(false);
        },
        async () => {
          const success = await tryReverseGeocode();
          if (!success) fallbackTimezone();
          setIsLocating(false);
        },
        { timeout: 8000, enableHighAccuracy: true }
      );
      return;
    }

    const success = await tryReverseGeocode();
    if (!success) fallbackTimezone();
    setIsLocating(false);
  };

  const fallbackTimezone = () => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const cityFromTz = tz.split("/")[1]?.replace(/_/g, " ");
      if (cityFromTz) {
        updateLocation(cityFromTz);
        return;
      }
    } catch {}
    updateLocation("Current Location");
  };

  const updateLocation = (newLoc: string, searchCity?: string, triggerFilter = false) => {
    setLocation(newLoc);
    try {
      localStorage.setItem("seatly_user_location", newLoc);
    } catch {}

    if (triggerFilter && pathname === "/") {
      const cityToFilter = searchCity || newLoc.split(",")[0].trim();
      router.push(`/?q=${encodeURIComponent(cityToFilter)}`, { scroll: false });
    }
  };

  // 4. Live suggestions search (Debounced)
  const searchLocations = useCallback(async (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const results: LocationSuggestion[] = [];

    // A. Match against registered restaurant cities in database
    availableCities.forEach((item) => {
      if (item.city.toLowerCase().includes(q)) {
        results.push({
          id: `db-${item.city}`,
          primary: item.city,
          secondary: `${item.count} venue${item.count > 1 ? "s" : ""} on Seatly`,
          isVenueCity: true,
          venueCount: item.count,
        });
      }
    });

    // B. Fetch global location suggestions via OpenStreetMap Nominatim
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        query
      )}&format=json&addressdetails=1&limit=5`;

      const res = await fetch(url, {
        headers: { "Accept-Language": "en" },
      });

      if (res.ok) {
        interface NominatimItem {
          place_id?: number | string;
          address?: {
            city?: string;
            town?: string;
            village?: string;
            suburb?: string;
            state?: string;
            county?: string;
            country?: string;
          };
          name?: string;
          display_name: string;
          lat: string;
          lon: string;
        }

        const data: NominatimItem[] = await res.json();
        data.forEach((item) => {
          const addr = item.address || {};
          const primaryName =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.suburb ||
            item.name ||
            item.display_name.split(",")[0];

          const secondaryParts = [
            addr.state || addr.county,
            addr.country,
          ].filter(Boolean);

          const secondaryName = secondaryParts.join(", ") || item.display_name;

          // Prevent duplicate with database city
          if (!results.some((r) => r.primary.toLowerCase() === primaryName.toLowerCase())) {
            results.push({
              id: `osm-${item.place_id}`,
              primary: primaryName,
              secondary: secondaryName,
              isVenueCity: false,
            });
          }
        });
      }
    } catch (err) {
      console.warn("Location suggestion fetch failed:", err);
    }

    setSuggestions(results);
    setIsSearching(false);
  }, [availableCities]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery) {
        searchLocations(searchQuery);
      } else {
        setSuggestions([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, searchLocations]);

  const handleSelectSuggestion = (s: LocationSuggestion | string) => {
    let displayLoc = "";
    let searchCity = "";

    if (typeof s === "string") {
      displayLoc = s;
      searchCity = s.split(",")[0].trim();
    } else {
      displayLoc = s.isVenueCity
        ? s.primary
        : `${s.primary}, ${s.secondary.split(",")[0].trim()}`;
      searchCity = s.primary;
    }

    updateLocation(displayLoc, searchCity, true);
    setIsOpen(false);
    setSearchQuery("");
  };

  const dropdownContent = (
    <>
      {/* Search Input Bar */}
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-4 h-4 text-neutral-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search city, area or landmark..."
          className="w-full pl-9 pr-8 py-2 rounded-xl bg-neutral-900 border border-neutral-700/80 text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-tangerine-500 transition-colors"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-2.5 p-0.5 rounded-md text-neutral-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : isSearching ? (
          <Loader2 className="absolute right-2.5 w-3.5 h-3.5 text-tangerine-400 animate-spin" />
        ) : null}
      </div>

      {/* Current GPS Action */}
      <button
        type="button"
        onClick={() => {
          detectLocation(true);
          setIsOpen(false);
        }}
        disabled={isLocating}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-tangerine-500/10 hover:bg-tangerine-500/20 border border-tangerine-500/30 text-tangerine-400 text-xs font-semibold transition-colors text-left"
      >
        <Crosshair className="w-4 h-4 flex-shrink-0" />
        <div className="flex-1">
          <span>Use current GPS location</span>
          <p className="text-[10px] text-neutral-400 font-normal">
            Detect location via device coordinates
          </p>
        </div>
      </button>

      {/* Suggestions List */}
      <div className="space-y-1 max-h-60 overflow-y-auto no-scrollbar pt-1">
        {/* When typing: Show matching suggestions */}
        {searchQuery.trim() ? (
          suggestions.length > 0 ? (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold px-2 pb-1">
                Location Suggestions
              </div>
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSuggestion(s)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-neutral-900 text-left transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin
                      className={`w-4 h-4 flex-shrink-0 ${
                        s.isVenueCity ? "text-tangerine-400" : "text-neutral-500 group-hover:text-neutral-300"
                      }`}
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-neutral-200 block truncate group-hover:text-white">
                        {s.primary}
                      </span>
                      <span className="text-[10px] text-neutral-400 block truncate">
                        {s.secondary}
                      </span>
                    </div>
                  </div>

                  {s.isVenueCity && (
                    <span className="px-2 py-0.5 rounded-full bg-tangerine-500/20 text-tangerine-400 text-[10px] font-bold whitespace-nowrap flex-shrink-0">
                      {s.venueCount} spot{s.venueCount && s.venueCount > 1 ? "s" : ""}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : !isSearching ? (
            <div className="p-4 text-center text-xs text-neutral-400 space-y-1">
              <p>No locations found matching &ldquo;{searchQuery}&rdquo;</p>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(searchQuery)}
                className="text-tangerine-400 font-semibold hover:underline text-xs inline-flex items-center gap-1 mt-1"
              >
                <span>Use &ldquo;{searchQuery}&rdquo; anyway</span>
                <Check className="w-3 h-3" />
              </button>
            </div>
          ) : null
        ) : (
          /* When empty: Show Popular / Registered Cities */
          availableCities.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold px-2 pb-1 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-tangerine-400" />
                <span>Popular Dining Cities</span>
              </div>
              {availableCities.map((c) => (
                <button
                  key={c.city}
                  type="button"
                  onClick={() => handleSelectSuggestion(c.city)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-neutral-900 text-left transition-colors group"
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-tangerine-400 flex-shrink-0" />
                    <span className="text-xs font-semibold text-neutral-200 group-hover:text-white">
                      {c.city}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-400 text-[10px] font-semibold">
                    {c.count} venue{c.count > 1 ? "s" : ""}
                  </span>
                </button>
              ))}
            </div>
          )
        )}
      </div>
    </>
  );

  // Mobile Version: Full-width inline expandable accordion card in the drawer
  if (isMobile) {
    return (
      <div
        ref={containerRef}
        className={`w-full rounded-xl bg-neutral-900/60 border border-neutral-800 overflow-hidden transition-all ${className}`}
      >
        {/* Header Trigger Row */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-neutral-800/40 transition-colors"
          aria-expanded={isOpen}
        >
          <span className="text-xs font-semibold text-neutral-300">Dining City</span>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900/90 border text-xs text-neutral-300 font-medium transition-all shadow-sm ${
              isOpen
                ? "border-tangerine-500/60 ring-2 ring-tangerine-500/20 text-white"
                : "border-neutral-800 hover:border-neutral-700"
            }`}
          >
            {isLocating ? (
              <Loader2 className="w-3.5 h-3.5 text-tangerine-400 animate-spin flex-shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-tangerine-400 flex-shrink-0" />
            )}

            <span className="truncate max-w-[140px] text-left">
              {location}
            </span>

            <ChevronDown
              className={`w-3.5 h-3.5 text-neutral-500 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-tangerine-400" : ""
              }`}
            />
          </div>
        </button>

        {/* Inline Expandable Panel (Full width of the drawer, zero overflow) */}
        {isOpen && (
          <div className="p-3 pt-2.5 border-t border-neutral-800/80 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
            {dropdownContent}
          </div>
        )}
      </div>
    );
  }

  // Desktop Version: Sleek Navbar Trigger Pill with floating dropdown popover
  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Location Trigger Pill */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`group relative inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900/90 hover:bg-neutral-800/90 border border-neutral-800 hover:border-neutral-700 text-xs text-neutral-300 hover:text-white font-medium transition-all shadow-sm active:scale-95 ${
          isOpen ? "border-tangerine-500/60 ring-2 ring-tangerine-500/20" : ""
        }`}
        title="Change dining location"
      >
        {isLocating ? (
          <Loader2 className="w-3.5 h-3.5 text-tangerine-400 animate-spin flex-shrink-0" />
        ) : (
          <MapPin className="w-3.5 h-3.5 text-tangerine-400 group-hover:scale-110 transition-transform flex-shrink-0" />
        )}

        <span className="truncate max-w-[120px] sm:max-w-[160px] text-left">
          {location}
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 text-neutral-500 group-hover:text-neutral-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-tangerine-400" : ""
          }`}
        />
      </button>

      {/* Location Autocomplete Dropdown Popover (Desktop) */}
      {isOpen && (
        <div
          className="absolute left-0 top-full mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-2xl bg-neutral-950/95 backdrop-blur-xl border border-neutral-800/90 shadow-2xl shadow-black/80 z-50 p-3 space-y-3 animate-in fade-in zoom-in-95 duration-150"
        >
          {dropdownContent}
        </div>
      )}
    </div>
  );
}
