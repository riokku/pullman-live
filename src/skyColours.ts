import * as THREE from 'three';

/** A pair of colours at each height of the sun, lowest first: [sun altitude in degrees, first colour, second colour]. */
export type ColourStops = readonly (readonly [number, string, string])[];

const next = new THREE.Color();

/** Blends between the stops either side of the sun's altitude, into `a` and `b`. */
export function coloursAt(stops: ColourStops, altitude: number, a: THREE.Color, b: THREE.Color): void {
  let i = stops.findIndex(([stop]) => altitude <= stop);
  if (i < 0) i = stops.length - 1;
  const [to, a1, b1] = stops[i];
  const [from, a0, b0] = stops[Math.max(0, i - 1)];
  const t = to === from ? 1 : THREE.MathUtils.clamp((altitude - from) / (to - from), 0, 1);
  a.set(a0).lerp(next.set(a1), t);
  b.set(b0).lerp(next.set(b1), t);
}

/** Moves a colour toward grey of the same brightness, a little darker. */
export function greyed(colour: THREE.Color, amount: number, darken: number): void {
  if (amount <= 0) return;
  const lum = colour.r * 0.299 + colour.g * 0.587 + colour.b * 0.114;
  colour.lerp(next.setRGB(lum * darken * 0.97, lum * darken, lum * darken * 1.04), amount);
}
