"use server";

import prisma from "@/lib/prisma";

export interface CityVenueCount {
  city: string;
  count: number;
}

export async function getAvailableCities(): Promise<CityVenueCount[]> {
  try {
    const venues = await prisma.restaurant.findMany({
      where: { status: "APPROVED" },
      select: { city: true },
    });

    const cityCounts: Record<string, number> = {};
    for (const v of venues) {
      if (!v.city) continue;
      const normalized = v.city.trim();
      cityCounts[normalized] = (cityCounts[normalized] || 0) + 1;
    }

    return Object.entries(cityCounts).map(([city, count]) => ({
      city,
      count,
    }));
  } catch (err) {
    console.error("Failed to fetch available cities:", err);
    return [];
  }
}

export interface SearchSuggestionsResult {
  cities: { city: string; count: number }[];
  cuisines: string[];
  venues: { id: string; name: string; city: string; cuisine: string; slug: string }[];
}

export async function getSearchSuggestions(query: string): Promise<SearchSuggestionsResult> {
  const q = (query || "").trim().slice(0, 100).toLowerCase();
  if (!q) {
    return { cities: [], cuisines: [], venues: [] };
  }

  try {
    const venues = await prisma.restaurant.findMany({
      where: { status: "APPROVED" },
      select: { id: true, name: true, city: true, cuisine: true, slug: true, vibes: true },
    });

    const matchingCitiesMap: Record<string, number> = {};
    const matchingCuisines = new Set<string>();
    const matchingVenues: { id: string; name: string; city: string; cuisine: string; slug: string }[] = [];

    for (const v of venues) {
      // Check city
      if (v.city && v.city.toLowerCase().includes(q)) {
        matchingCitiesMap[v.city] = (matchingCitiesMap[v.city] || 0) + 1;
      }
      // Check cuisine
      if (v.cuisine && v.cuisine.toLowerCase().includes(q)) {
        matchingCuisines.add(v.cuisine);
      }
      // Check venue name or vibes
      const matchesName = v.name && v.name.toLowerCase().includes(q);
      const matchesVibes = v.vibes && v.vibes.toLowerCase().includes(q);
      if (matchesName || matchesVibes) {
        matchingVenues.push({
          id: v.id,
          name: v.name,
          city: v.city,
          cuisine: v.cuisine,
          slug: v.slug,
        });
      }
    }

    const cities = Object.entries(matchingCitiesMap).map(([city, count]) => ({
      city,
      count,
    }));

    return {
      cities,
      cuisines: Array.from(matchingCuisines).slice(0, 5),
      venues: matchingVenues.slice(0, 5),
    };
  } catch (err) {
    console.error("Failed to fetch search suggestions:", err);
    return { cities: [], cuisines: [], venues: [] };
  }
}
