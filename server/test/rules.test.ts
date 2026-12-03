import { describe, expect, it } from 'vitest';
import { canMakeOutfit, checkOutfit, outfitKey } from '../src/services/outfit-rules.js';
import { createWeatherService, seasonFor } from '../src/services/weather.js';

const piece = (id: string, category: Parameters<typeof checkOutfit>[0][number]['category']) => ({ id, category });

describe('outfit rules', () => {
  it('accepts the three kinds of base', () => {
    expect(checkOutfit([piece('a', 'top'), piece('b', 'bottom'), piece('c', 'footwear')]).ok).toBe(true);
    expect(checkOutfit([piece('a', 'dress'), piece('b', 'accessory')]).ok).toBe(true);
    expect(checkOutfit([piece('a', 'ethnic'), piece('b', 'bottom')]).ok).toBe(true);
  });

  it('rejects incomplete or overloaded outfits', () => {
    expect(checkOutfit([piece('a', 'top')]).ok).toBe(false);
    expect(checkOutfit([piece('a', 'dress'), piece('b', 'top')]).ok).toBe(false);
    expect(checkOutfit([piece('a', 'top'), piece('b', 'bottom'), piece('c', 'footwear'), piece('d', 'footwear')]).ok).toBe(false);
    const accessories = ['c', 'd', 'e', 'f'].map((id) => piece(id, 'accessory'));
    expect(checkOutfit([piece('a', 'dress'), ...accessories]).ok).toBe(false);
    expect(checkOutfit([piece('a', 'top'), piece('a', 'top'), piece('b', 'bottom')]).ok).toBe(false);
  });

  it('knows whether a wardrobe can make any outfit', () => {
    expect(canMakeOutfit(['top', 'footwear'])).toBe(false);
    expect(canMakeOutfit(['top', 'bottom'])).toBe(true);
    expect(canMakeOutfit(['ethnic'])).toBe(true);
  });

  it('treats the same pieces in any order as one outfit', () => {
    expect(outfitKey(['b', 'a'])).toBe(outfitKey(['a', 'b']));
  });
});

describe('weather', () => {
  it('maps conditions to a season', () => {
    expect(seasonFor(12, 0, 0)).toBe('winter');
    expect(seasonFor(28, 61, 80)).toBe('monsoon');
    expect(seasonFor(34, 0, 0)).toBe('summer');
  });

  it('prefers the Indian match, caches, and returns null on failure', async () => {
    let calls = 0;
    const fetchImpl = (async (url: string) => {
      calls += 1;
      const body = url.includes('geocoding')
        ? { results: [{ name: 'Hyderabad', country: 'Pakistan', country_code: 'PK', latitude: 25, longitude: 68 }, { name: 'Hyderabad', country: 'India', country_code: 'IN', latitude: 17.4, longitude: 78.5 }] }
        : { current: { temperature_2m: 29.6, apparent_temperature: 31.2, relative_humidity_2m: 55, weather_code: 2 }, daily: { precipitation_probability_max: [10] } };
      return new Response(JSON.stringify(body));
    }) as typeof fetch;
    const weather = createWeatherService(fetchImpl);

    const first = await weather.forCity('Hyderabad');
    expect(first?.country).toBe('India');
    await weather.forCity('hyderabad');
    expect(calls).toBe(2);

    const broken = createWeatherService((async () => new Response('nope', { status: 500 })) as typeof fetch);
    expect(await broken.forCity('Pune')).toBeNull();
  });
});
