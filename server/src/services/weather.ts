import type { Season } from '../models/wardrobe.js';

export interface Weather {
  city: string;
  country: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  rainChance: number;
  condition: string;
  /** The wardrobe season these conditions call for. */
  season: Exclude<Season, 'all-season'>;
}

export interface WeatherService {
  forCity(city: string): Promise<Weather | null>;
}

const CONDITIONS: Array<[number[], string]> = [
  [[0], 'Clear sky'],
  [[1, 2], 'Partly cloudy'],
  [[3], 'Overcast'],
  [[45, 48], 'Fog'],
  [[51, 53, 55, 56, 57], 'Drizzle'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'Rain'],
  [[71, 73, 75, 77, 85, 86], 'Snow'],
  [[95, 96, 99], 'Thunderstorm'],
];
const RAINY = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

export function describeCode(code: number): string {
  return CONDITIONS.find(([codes]) => codes.includes(code))?.[1] ?? 'Mixed conditions';
}

/** Maps conditions to the season a wardrobe item is tagged for. */
export function seasonFor(temperatureC: number, code: number, rainChance: number): Weather['season'] {
  if (RAINY.has(code) || rainChance >= 60) return 'monsoon';
  if (temperatureC >= 27) return 'summer';
  if (temperatureC <= 18) return 'winter';
  return 'summer';
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;

/**
 * Live weather from Open-Meteo (free, no API key). Results are cached per
 * city for 15 minutes; the cache is bounded so arbitrary city names can't
 * grow it without limit.
 */
export function createWeatherService(fetchImpl: typeof fetch = fetch): WeatherService {
  const cache = new Map<string, { at: number; value: Weather | null }>();

  async function getJson(url: string): Promise<unknown> {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
    return response.json();
  }

  async function lookup(city: string): Promise<Weather | null> {
    const geo = (await getJson(
      `https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=${encodeURIComponent(city)}`,
    )) as { results?: Array<{ name: string; country?: string; country_code?: string; latitude: number; longitude: number }> };
    const results = geo.results ?? [];
    // Most users are in India; prefer an Indian match when the name is ambiguous.
    const place = results.find((result) => result.country_code === 'IN') ?? results[0];
    if (!place) return null;

    const forecast = (await getJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code' +
        '&daily=precipitation_probability_max&forecast_days=1&timezone=auto',
    )) as {
      current?: { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; weather_code: number };
      daily?: { precipitation_probability_max?: Array<number | null> };
    };
    const now = forecast.current;
    if (!now) return null;
    const rainChance = forecast.daily?.precipitation_probability_max?.[0] ?? 0;
    return {
      city: place.name,
      country: place.country ?? '',
      temperatureC: Math.round(now.temperature_2m),
      feelsLikeC: Math.round(now.apparent_temperature),
      humidity: Math.round(now.relative_humidity_2m),
      rainChance,
      condition: describeCode(now.weather_code),
      season: seasonFor(now.temperature_2m, now.weather_code, rainChance),
    };
  }

  return {
    async forCity(rawCity) {
      const city = rawCity.trim().toLowerCase();
      if (!city) return null;
      const cached = cache.get(city);
      if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;

      let value: Weather | null;
      try {
        value = await lookup(city);
      } catch (err) {
        console.warn('Weather lookup failed:', (err as Error).message);
        return null; // weather is a nice-to-have; never fail the request for it
      }
      if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(city, { at: Date.now(), value });
      return value;
    },
  };
}
