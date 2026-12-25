// Fits simple roofs (gable, hip, flat, one slope) to lidar points. Points are [u, w, height], in a house's own
// directions; a rectangle is [u0, u1, w0, w1]. The kinds are those of ROOF_KINDS in src/houseSurvey.ts.

/** Each kind, and how much worse than the plainest it must do to be picked (metres). */
const KINDS = {
  gu: 0, gw: 0, hip: 0.004, 'gu@-0.3': 0.015, 'gu@0.3': 0.015, 'gw@-0.3': 0.015, 'gw@0.3': 0.015,
  flat: 0.02, 'su+': 0.02, 'su-': 0.02, 'sw+': 0.02, 'sw-': 0.02,
};
/** A point further than this from the roof counts no more than this (metres): it's a branch, a vent or another roof. */
const FAR = 0.45;

/** How far up its slope a roof of this kind is at a spot: 0 at the eaves, 1 at the ridge. */
export function shareUp(kind, [u0, u1, w0, w1]) {
  const uc = (u0 + u1) / 2, wc = (w0 + w1) / 2, a = (u1 - u0) / 2, b = (w1 - w0) / 2, [shape, off = '0'] = kind.split('@'), o = Number(off), least = Math.min(a, b);
  switch (shape) {
    case 'flat': return () => 0;
    case 'gu': return (u, w) => 1 - (w > wc + o * b ? (w - wc - o * b) / (1 - o) : (wc + o * b - w) / (1 + o)) / b;
    case 'gw': return (u) => 1 - (u > uc + o * a ? (u - uc - o * a) / (1 - o) : (uc + o * a - u) / (1 + o)) / a;
    case 'hip': return (u, w) => Math.min(1, (a - Math.abs(u - uc)) / least, (b - Math.abs(w - wc)) / least);
    case 'su+': return (u) => (u - u0) / (2 * a);
    case 'su-': return (u) => (u1 - u) / (2 * a);
    case 'sw+': return (u, w) => (w - w0) / (2 * b);
    default: return (u, w) => (w1 - w) / (2 * b);
  }
}

/** How far across a roof its slope runs, from eaves to ridge. */
function run(kind, [u0, u1, w0, w1]) {
  const a = (u1 - u0) / 2, b = (w1 - w0) / 2;
  if (kind[0] === 'g') return kind[1] === 'u' ? b : a;
  if (kind === 'hip') return Math.min(a, b);
  return kind[0] === 's' ? 2 * (kind[1] === 'u' ? a : b) : 1;
}

/** The eaves and rise that suit the points best, ignoring strays: `miss` is how far off they are (metres, averaged). */
function bestHeights(points, share, flat, across) {
  const shares = points.map((p) => share(p[0], p[1])), count = points.length;
  const missOf = (eaves, rise) => points.reduce((sum, p, i) => sum + Math.min(FAR, Math.abs(p[2] - eaves - rise * shares[i])), 0);
  let best = { miss: Infinity, eaves: 0, rise: 0 };
  for (const pitch of flat ? [0] : [0.12, 0.25, 0.4, 0.6, 0.8, 1.05]) {
    const rise = pitch * across, feet = points.map((p, i) => p[2] - rise * shares[i]).sort((a, b) => a - b);
    for (const at of [0.3, 0.5, 0.7]) {
      const eaves = feet[Math.floor(count * at)], miss = missOf(eaves, rise);
      if (miss < best.miss) best = { miss, eaves, rise };
    }
  }
  let { eaves, rise } = best;
  // Then a straight-line fit, over and over, where the points nearest the roof count most.
  for (let go = 0; go < 6; go++) {
    let a = 0, b = 0, c = 0, d = 0, g = 0;
    for (let i = 0; i < count; i++) {
      const away = Math.abs(points[i][2] - eaves - rise * shares[i]);
      if (away > 0.6) continue;
      const w = 1 / Math.max(away, 0.05), s = shares[i], y = points[i][2];
      a += w; b += w * s; c += w * s * s; d += w * y; g += w * s * y;
    }
    if (flat) { if (a) eaves = d / a; continue; }
    const whole = a * c - b * b;
    if (whole < 1e-6) break;
    eaves = (d * c - b * g) / whole;
    rise = (a * g - b * d) / whole;
  }
  return { miss: missOf(eaves, rise) / count, eaves, rise };
}

/** The one roof that suits a rectangle best; null if there are too few points on it. */
export function fitRoof(points, rect, most = 350) {
  const [u0, u1, w0, w1] = rect, du = u1 - u0, dw = w1 - w0;
  const on = points.filter((p) => p[0] > u0 + 0.1 && p[0] < u1 - 0.1 && p[1] > w0 + 0.1 && p[1] < w1 - 0.1);
  if (on.length < 12) return null;
  const every = Math.max(1, Math.floor(on.length / most)), some = on.filter((_, i) => i % every === 0);
  // A long narrow strip is a porch or a lean-to: it slopes across, or is flat.
  const strip = Math.min(du, dw) < 2.6 && Math.max(du, dw) > 1.8 * Math.min(du, dw);
  let best = null;
  for (const [kind, extra] of Object.entries(KINDS)) {
    if (strip && kind !== 'flat' && !kind.startsWith(du < dw ? 'su' : 'sw')) continue;
    if (kind === 'hip' && Math.min(du, dw) < 3) continue;
    const flat = kind === 'flat', across = run(kind, rect), { miss, eaves, rise } = bestHeights(some, shareUp(kind, rect), flat, across);
    if (!flat && (rise < 0.14 * across || rise > 1.5 * across)) continue;
    if (!best || miss + extra < best.cost) best = { cost: miss + extra, miss, kind, eaves, rise: flat ? 0 : rise, rect, seen: on.length, cover: on.length / (du * dw) };
  }
  return best;
}

/** The roof over a rectangle, or several if it's plainly better cut up (at most `deep` times over). */
export function fitRoofs(points, rect, deep) {
  const whole = fitRoof(points, rect);
  if (!whole) return [];
  if (!deep || whole.miss < 0.07) return [whole];
  let best = null;
  const tryCut = (axis, at, most) => {
    const one = [...rect], two = [...rect];
    one[axis * 2 + 1] = at;
    two[axis * 2] = at;
    const a = fitRoof(points, one, most), b = fitRoof(points, two, most);
    if (!a || !b) return;
    // Two slopes meeting at the cut are a gable.
    const way = 'uw'[axis];
    if (a.kind === `s${way}+` && b.kind === `s${way}-`) return;
    const cost = (a.cost * a.seen + b.cost * b.seen) / (a.seen + b.seen);
    if (!best || cost < best.cost) best = { cost, one, two, axis, at };
  };
  for (const axis of [0, 1]) for (let at = rect[axis * 2] + 1.6; at <= rect[axis * 2 + 1] - 1.6; at += 0.7) tryCut(axis, at, 90);
  if (!best) return [whole];
  const { axis, at } = best;
  best = null;
  for (let by = -0.45; by < 0.5; by += 0.15) tryCut(axis, at + by, 250);
  if (best && best.cost < whole.cost * 0.72 && whole.cost - best.cost > 0.035) return [...fitRoofs(points, best.one, deep - 1), ...fitRoofs(points, best.two, deep - 1)];
  return [whole];
}
