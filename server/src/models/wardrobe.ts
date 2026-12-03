/** The wardrobe vocabulary, shared by the database, validation and AI prompts. */

export const CATEGORIES = ['top', 'bottom', 'dress', 'outerwear', 'ethnic', 'footwear', 'accessory'] as const;
export type Category = (typeof CATEGORIES)[number];

// Indian seasons: monsoon matters more than spring or autumn.
export const SEASONS = ['summer', 'monsoon', 'winter', 'all-season'] as const;
export type Season = (typeof SEASONS)[number];

/** 1 = loungewear … 5 = black tie / wedding. */
export const FORMALITY = { min: 1, max: 5 } as const;
