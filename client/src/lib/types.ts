export interface Swatch {
  name: string;
  hex: string;
}

export interface Palette {
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  undertone: 'warm' | 'cool' | 'neutral' | 'olive';
  confidence: 'low' | 'medium' | 'high';
  summary: string;
  best: Swatch[];
  neutrals: Swatch[];
  avoid: Swatch[];
  createdAt?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  city: string;
  palette: Palette | null;
  createdAt: string;
}

export const CATEGORIES = [
  { value: 'top', label: 'Tops' },
  { value: 'bottom', label: 'Bottoms' },
  { value: 'dress', label: 'Dresses' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'ethnic', label: 'Ethnic' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'accessory', label: 'Accessories' },
] as const;
export type Category = (typeof CATEGORIES)[number]['value'];

export const SEASONS = [
  { value: 'summer', label: 'Summer' },
  { value: 'monsoon', label: 'Monsoon' },
  { value: 'winter', label: 'Winter' },
  { value: 'all-season', label: 'All season' },
] as const;
export type Season = (typeof SEASONS)[number]['value'];

export const FORMALITY_LABELS = ['Lounge', 'Casual', 'Smart casual', 'Formal', 'Festive / black tie'] as const;

export interface GarmentFields {
  name: string;
  category: Category;
  colors: string[];
  pattern: string;
  seasons: Season[];
  occasions: string[];
  formality: number;
  brand: string;
  notes: string;
  /** Rupees paid, if the user entered it. */
  price: number | null;
}

export interface Garment extends GarmentFields {
  id: string;
  imageUrl: string | null;
  aiTagged: boolean;
  wearCount: number;
  lastWornAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What the AI suggests for a photo. */
export type GarmentTags = Omit<GarmentFields, 'brand' | 'notes' | 'price'>;

export const categoryLabel = (value: string) => CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** A garment as it appears inside an outfit (a trimmed copy). */
export interface OutfitPiece {
  id: string;
  name: string;
  category: Category;
  colors: string[];
  imageUrl: string | null;
}

export interface Outfit {
  id: string;
  title: string;
  items: OutfitPiece[];
  occasion: string;
  reason: string;
  favorite: boolean;
  source: 'ai' | 'manual';
  createdAt: string;
}

export interface SuggestedOutfit {
  title: string;
  itemIds: string[];
  reason: string;
  tip: string;
}

export interface Weather {
  city: string;
  country: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  rainChance: number;
  condition: string;
  season: Season;
}

export interface OutfitPlan {
  id: string;
  date: string;
  worn: boolean;
  outfit: Outfit | null;
}

export const OCCASIONS = ['Everyday', 'College', 'Office', 'Date night', 'Party', 'Festival', 'Wedding', 'Travel', 'Gym'] as const;
