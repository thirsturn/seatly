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
  const q = query.trim().toLowerCase();
  if (!q) {
    return { cities: [], cuisines: [], venues: [] };
  }

  try {
    const venues = await prisma.restaurant.findMany({
      where: { status: "APPROVED" },
      select: { id: true, name: true, city: true, cuisine: true, slug: true },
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
      // Check venue name
      if (v.name && v.name.toLowerCase().includes(q)) {
        matchingVenues.push(v);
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
