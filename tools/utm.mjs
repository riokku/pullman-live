// Latitude/longitude to UTM (Universal Transverse Mercator) easting/northing,
// used to look up heights in the USGS elevation tiles, which are stored in UTM.
// Krüger series (accurate to well under a millimetre within a zone).
const a = 6378137;
const f = 1 / 298.257222101; // GRS80 (NAD83)
const k0 = 0.9996;

const n = f / (2 - f);
const A = (a / (1 + n)) * (1 + n * n / 4 + n ** 4 / 64);
const alpha = [
  n / 2 - (2 / 3) * n * n + (5 / 16) * n ** 3,
  (13 / 48) * n * n - (3 / 5) * n ** 3,
  (61 / 240) * n ** 3,
];

export function toUtm(lat, lon, zone) {
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180 - lon0;
  const e2n = (2 * Math.sqrt(n)) / (1 + n);
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e2n * Math.atanh(e2n * Math.sin(phi)));
  const xiP = Math.atan2(t, Math.cos(lambda));
  const etaP = Math.atanh(Math.sin(lambda) / Math.sqrt(1 + t * t));
  let xi = xiP, eta = etaP;
  for (let j = 1; j <= 3; j++) {
    xi += alpha[j - 1] * Math.sin(2 * j * xiP) * Math.cosh(2 * j * etaP);
    eta += alpha[j - 1] * Math.cos(2 * j * xiP) * Math.sinh(2 * j * etaP);
  }
  return { easting: 500000 + k0 * A * eta, northing: k0 * A * xi };
}
