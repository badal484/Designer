// Everyday colour words that CSS doesn't know, mapped to a close swatch.
const EXTRA: Record<string, string> = {
  'off-white': '#f4f1e8',
  cream: '#f3ead3',
  mustard: '#d4a017',
  rust: '#b7410e',
  'bottle green': '#1f4d2b',
  'sky blue': '#87ceeb',
  maroon: '#800000',
  charcoal: '#36454f',
  denim: '#3b5b8c',
  camel: '#c19a6b',
  nude: '#e3bc9a',
  'rose gold': '#b76e79',
  multicolour: 'conic-gradient(#e8a33d, #2b3486, #b42318, #1f7a4d, #e8a33d)',
  multicolor: 'conic-gradient(#e8a33d, #2b3486, #b42318, #1f7a4d, #e8a33d)',
};

/** A CSS background for a colour name, or null when it isn't recognisable. */
export function swatchFor(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (EXTRA[key]) return EXTRA[key];
  const compact = key.replace(/[\s-]+/g, '');
  if (typeof CSS !== 'undefined' && CSS.supports('color', compact)) return compact;
  return null;
}
