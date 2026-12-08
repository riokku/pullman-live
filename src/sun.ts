// Where the sun is in Pullman's sky at a given moment (a standard low-precision
// solar formula, accurate to well under a degree, which is plenty for lighting).

const RAD = Math.PI / 180;
export const PULLMAN = { lat: 46.7298, lon: -117.1817 };

/** Altitude above the horizon and compass bearing (0 = north, 90 = east), in degrees. */
export function sunPosition(date: Date, lat = PULLMAN.lat, lon = PULLMAN.lon): { altitude: number; azimuth: number } {
  const d = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0; // days since 1 Jan 2000, noon UTC
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const hourAngle = ((gmst * 15 + lon) * RAD - ra);
  const phi = lat * RAD;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle));
  const azimuth = Math.atan2(-Math.sin(hourAngle), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(hourAngle));
  return { altitude: altitude / RAD, azimuth: ((azimuth / RAD) + 360) % 360 };
}

/** A unit vector pointing at the sun, in map axes (x east, y up, z south). */
export function sunDirection(altitude: number, azimuth: number): { x: number; y: number; z: number } {
  const alt = altitude * RAD, az = azimuth * RAD;
  return { x: Math.cos(alt) * Math.sin(az), y: Math.sin(alt), z: -Math.cos(alt) * Math.cos(az) };
}
