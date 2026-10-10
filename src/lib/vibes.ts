import { 
  Sparkles, 
  Laptop, 
  Coffee, 
  Wine, 
  Trees, 
  Building2, 
  Heart,
  LucideIcon
} from "lucide-react";

export interface VibeItem {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
}

export const AVAILABLE_VIBES: VibeItem[] = [
  {
    id: "coffee",
    label: "Specialty Coffee",
    description: "Artisanal espresso, pour-overs, and cozy bakery ambiance",
    icon: Coffee,
    keywords: ["coffee", "cafe", "café", "espresso", "bakery", "roastery", "brew"],
  },
  {
    id: "work",
    label: "Work-Friendly",
    description: "High-speed Wi-Fi, power outlets, and laptop-friendly focus tables",
    icon: Laptop,
    keywords: ["work", "laptop", "study", "quiet", "wifi", "coworking", "focus"],
  },
  {
    id: "romantic",
    label: "Romantic",
    description: "Intimate candlelit dining, wine pairings, and date-night charm",
    icon: Wine,
    keywords: ["romantic", "date", "intimate", "candle", "bistro", "wine", "cozy"],
  },
  {
    id: "patio",
    label: "Outdoor Patio",
    description: "Open-air garden terrace, umbrella tables, and fresh air dining",
    icon: Trees,
    keywords: ["patio", "outdoor", "terrace", "garden", "open-air", "alfresco", "veranda"],
  },
  {
    id: "rooftop",
    label: "Rooftop View",
    description: "Elevated skyline panoramas, sunset cocktails, and breeze lounge",
    icon: Building2,
    keywords: ["rooftop", "skyline", "view", "panoramic", "lounge", "deck", "scenic"],
  },
  {
    id: "pet",
    label: "Pet-Friendly",
    description: "Welcoming spaces for furry companions and dog lovers",
    icon: Heart,
    keywords: ["pet", "dog", "puppy", "pets", "pet-friendly", "dog-friendly"],
  },
];

export const ALLOWED_VIBE_IDS = new Set(AVAILABLE_VIBES.map((v) => v.id));

export const MAX_VIBES_PER_RESTAURANT = 6;

/**
 * Strictly sanitizes and validates an array of vibe IDs against the allowed whitelist.
 * Protects against unexpected types, prototype pollution, injection, and arbitrary values.
 */
export function sanitizeVibes(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const item of input) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().toLowerCase();
    if (ALLOWED_VIBE_IDS.has(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
      if (cleaned.length >= MAX_VIBES_PER_RESTAURANT) break;
    }
  }

  return cleaned;
}

/**
 * Safely parses JSON string or raw array into a validated list of vibe IDs.
 */
export function parseVibes(vibesData: unknown): string[] {
  if (!vibesData) return [];
  if (Array.isArray(vibesData)) {
    return sanitizeVibes(vibesData);
  }
  if (typeof vibesData === "string") {
    try {
      const parsed = JSON.parse(vibesData);
      return sanitizeVibes(parsed);
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Returns keywords associated with a given vibe ID for fallback searching.
 */
export function getVibeKeywords(vibeId: string): string[] {
  const match = AVAILABLE_VIBES.find((v) => v.id === vibeId.toLowerCase().trim());
  return match ? [match.id, ...match.keywords] : [vibeId.toLowerCase().trim()];
}
