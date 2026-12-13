/**
 * Pullman's weather, from the National Weather Service's observations at the
 * Pullman–Moscow airport (station KPUW), about 5 km east of downtown.
 */

export type Precipitation = 'rain' | 'snow' | null;

export interface Weather {
  /** when the station took the reading */
  observed: Date;
  /** e.g. "Light Snow", "Cloudy" */
  description: string;
  /** °C, or null if the station didn't report it recently */
  temperatureC: number | null;
  /** 0 for a clear sky to 1 for fully overcast */
  cloudCover: number;
  precipitation: Precipitation;
  /** how hard it's raining or snowing: 0.35 light, 0.65 moderate, 1 heavy */
  intensity: number;
  /** 0 for a clear view to 1 for thick fog */
  fog: number;
  /** Wind speed in km/h (0 when calm or not reported), and the direction it blows from in degrees (0 north, 90 east), null when calm or variable. */
  windKmh: number;
  windFromDeg: number | null;
}

const COVER: Record<string, number> = { SKC: 0, CLR: 0, FEW: 0.2, SCT: 0.45, BKN: 0.75, OVC: 1, VV: 1 };

/** Readings older than this are too old to show as "now". */
const STALE_MS = 3 * 60 * 60 * 1000;

interface Quantity { value: number | null }
interface Observation {
  timestamp: string;
  textDescription?: string;
  temperature?: Quantity;
  visibility?: Quantity;
  presentWeather?: { intensity?: string | null; weather?: string | null }[];
  cloudLayers?: { amount?: string }[];
  windSpeed?: Quantity;
  windDirection?: Quantity;
}

/** Reads the station's latest observations (a GeoJSON list from api.weather.gov). */
export function readObservations(json: unknown, now = new Date()): Weather | null {
  const features = (json as { features?: { properties?: Observation }[] })?.features ?? [];
  const observations = features
    .map((f) => f.properties)
    .filter((p): p is Observation => !!p && typeof p.timestamp === 'string')
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  const latest = observations[0];
  if (!latest || now.getTime() - Date.parse(latest.timestamp) > STALE_MS) return null;
  // The station sometimes leaves out a value in its newest reading; use the last one it gave within two hours.
  const recent = observations.filter((o) => Date.parse(latest.timestamp) - Date.parse(o.timestamp) <= 2 * 3600_000);
  const temperatureC = recent.map((o) => o.temperature?.value).find((v): v is number => typeof v === 'number') ?? null;
  const description = latest.textDescription ?? '';
  const words = description.toLowerCase();

  let cloudCover = Math.max(0, ...(latest.cloudLayers ?? []).map((l) => COVER[l.amount ?? ''] ?? 0));
  if (!latest.cloudLayers?.length) {
    cloudCover = /overcast|cloudy/.test(words) ? (words.includes('partly') ? 0.45 : words.includes('mostly') ? 0.75 : 1) : 0;
  }

  let precipitation: Precipitation = null;
  let intensity = 0;
  for (const w of latest.presentWeather ?? []) {
    const kind = w.weather ?? '';
    const type: Precipitation = /snow|ice_pellets|ice_crystals/.test(kind) ? 'snow'
      : /rain|drizzle|thunder|hail/.test(kind) ? 'rain' : null;
    if (!type) continue;
    const strength = w.intensity === 'heavy' ? 1 : w.intensity === 'light' ? 0.35 : 0.65;
    if (strength > intensity || (type === 'snow' && precipitation !== 'snow')) {
      precipitation = type;
      intensity = Math.max(intensity, strength);
    }
  }
  if (!precipitation) {
    // Fall back on the description when the coded weather is missing.
    if (/snow|flurr|sleet|ice pellets/.test(words)) precipitation = 'snow';
    else if (/rain|drizzle|shower|thunder/.test(words)) precipitation = 'rain';
    if (precipitation) intensity = words.includes('heavy') ? 1 : words.includes('light') || words.includes('drizzle') ? 0.35 : 0.65;
  }
  if (precipitation) cloudCover = Math.max(cloudCover, 0.85);

  const visibility = latest.visibility?.value;
  let fog = typeof visibility === 'number' ? clamp01((8000 - visibility) / 7000) : 0;
  if (/fog/.test(words)) fog = Math.max(fog, 0.7);
  else if (/mist|haze|smoke/.test(words)) fog = Math.max(fog, 0.35);

  // The station reports wind in km/h; a reading left out is taken from the last one within two hours.
  const windKmh = Math.max(0, recent.map((o) => o.windSpeed?.value).find((v): v is number => typeof v === 'number') ?? 0);
  const windFromDeg = windKmh > 0 ? recent.map((o) => o.windDirection?.value).find((v): v is number => typeof v === 'number') ?? null : null;

  return { observed: new Date(latest.timestamp), description, temperatureC, cloudCover, precipitation, intensity, fog, windKmh, windFromDeg };
}

/** "Light Snow · 28°F" */
export function weatherLine(w: Weather): string {
  const temp = w.temperatureC === null ? '' : ` · ${fahrenheit(w.temperatureC)}°F`;
  return `${w.description || 'Weather'}${temp}`;
}

export function fahrenheit(celsius: number): number {
  return Math.round(celsius * 9 / 5 + 32);
}

/** A small symbol for the weather, for the clock in the corner. */
export function weatherSymbol(w: Pick<Weather, 'precipitation' | 'cloudCover' | 'fog'>, night: boolean): string {
  if (w.precipitation === 'snow') return '❄';
  if (w.precipitation === 'rain') return '☂';
  if (w.fog >= 0.5) return '≋';
  if (w.cloudCover >= 0.7) return '☁';
  return night ? '☾' : '☀';
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Fetches the latest weather through our own server (see worker/index.ts). */
export async function fetchWeather(): Promise<Weather | null> {
  const res = await fetch('api/weather');
  if (!res.ok) return null;
  return readObservations(await res.json());
}
