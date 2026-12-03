export interface User {
  id: string;
  name: string;
  email: string;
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
}

export interface Garment extends GarmentFields {
  id: string;
  imageUrl: string | null;
  aiTagged: boolean;
  wearCount: number;
  createdAt: string;
  updatedAt: string;
}

/** What the AI suggests for a photo. */
export type GarmentTags = Omit<GarmentFields, 'brand' | 'notes'>;

export const categoryLabel = (value: string) => CATEGORIES.find((c) => c.value === value)?.label ?? value;
