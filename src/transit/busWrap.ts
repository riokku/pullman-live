import * as THREE from 'three';
import { patchShader } from '../shaderPatch';
import { seededRandom } from '../random';

/**
 * The buses' paint (decision 0203), after the real "Go Cougs!" bus Chris photographed: crimson, a
 * cougar's face as tall as the bus behind the front door, claw marks torn through to the crimson,
 * and big white lettering towards the back. It is our own painting, made here in code.
 *
 * It is drawn in metres: `s` back from the front of the bus, `y` up from the road.
 */
export const WRAP = { length: 10, low: 0.25, high: 3.35 };
export const CRIMSON = '#ad2440';
const DEEP_CRIMSON = '#7f1a2e';

/** The cougar's fur, from its darkest marks to its palest, and how light the fur must be to get each. */
const FUR: readonly (readonly [from: number, colour: string])[] = [[-9, '#38231a'], [0.1, '#6d472d'], [0.27, '#9f7143'], [0.43, '#cda366'], [0.6, '#ead193'], [0.78, '#fbf1cf']];

/** The middle of the face, and how far to each side its eyes are. */
export const FACE = 3.42;
const EYE = { out: 0.92, y: 2.83 };

/** Soft patches of light (+) and dark (-) fur on the face: how far out from its middle (both sides alike), how high, how big, how strong. */
const PATCHES: readonly (readonly [out: number, y: number, wide: number, tall: number, light: number])[] = [
  [0, 2.2, 0.24, 0.75, 0.16], [0.44, 2.05, 0.15, 0.55, -0.3], [0, 3.1, 0.12, 0.3, -0.3], [0.4, 3.2, 0.2, 0.14, 0.2],
  [0.92, 2.83, 0.52, 0.2, -0.5], [0.62, 2.5, 0.2, 0.16, 0.4], [1.1, 2.46, 0.4, 0.12, 0.36], [1.0, 3.2, 0.42, 0.1, 0.3],
  [0.42, 1.02, 0.36, 0.3, 0.62], [0.98, 1.2, 0.16, 0.36, -0.55], [0, 0.55, 0.34, 0.14, 0.5], [0.55, 0.55, 0.3, 0.1, -0.3],
  [1.35, 1.75, 0.34, 0.5, 0.26], [1.7, 1.0, 0.22, 0.5, -0.16], [1.75, 2.2, 0.16, 0.5, -0.2],
];

/** Smooth noise, about 0 to 1, from a table of seeded numbers. */
function noiseTable(): (x: number, y: number) => number {
  const random = seededRandom(1890), table = Float32Array.from({ length: 4096 }, () => random());
  const at = (i: number, j: number) => table[((i & 63) << 6) | (j & 63)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/** How light the fur is, 0 dark to 1 pale, at `s` back from the front and `y` up. */
export function furLight(s: number, y: number, noise: (x: number, y: number) => number): number {
  const out = Math.abs(s - FACE);
  let light = 0.52;
  for (const [po, py, wide, tall, strength] of PATCHES) light += strength * Math.exp(-(((out - po) / wide) ** 2) - ((y - py) / tall) ** 2);
  // Tufts that fan out from the nose, and broad blotches on the neck towards the front of the bus.
  const angle = Math.atan2(y - 1.4, s - FACE), far = Math.hypot(y - 1.4, s - FACE);
  light += (noise(angle * 7 + 30, far * 2.2) - 0.5) * 0.3 + (noise(angle * 19 + 60, far * 5) - 0.5) * 0.2;
  const neck = THREE.MathUtils.smoothstep(FACE - s, 1.5, 2.3);
  return light + neck * ((noise(s * 3.2, y * 3.2 + 9) - 0.5) * 0.7 - 0.12);
}

/** The claw marks: where each crosses the bottom of the bus, how wide it is, and its colour, front to back. */
const CLAWS: readonly (readonly [s: number, wide: number, colour: string])[] = [
  [4.5, 0.13, DEEP_CRIMSON], [4.68, 0.13, '#f7efdc'], [4.86, 0.2, '#6f8279'], [5.08, 0.12, '#3a1218'], [5.25, 0.12, '#f7efdc'],
  [5.52, 0.14, '#6f8279'], [5.7, 0.09, '#f7efdc'],
];
/** How much further back a claw mark is for each metre up. */
const RAKE = 0.42;
/** The fur ends, and the crimson starts, along this mark. */
const FUR_ENDS = 5.1;

type Ctx = CanvasRenderingContext2D;

/** What a bus wears: a picture of its two sides, and one of its front if that's painted too (`half` as wide each way from its middle). */
export interface Painting {
  sides: THREE.Texture;
  nose?: { map: THREE.Texture; half: number };
}

/** Paints one side, front at the left, on a canvas already scaled to metres with `y` up. */
function paintSide(ctx: Ctx, fur: HTMLCanvasElement, noise: (x: number, y: number) => number): void {
  const { length, low, high } = WRAP;
  const crimson = ctx.createLinearGradient(0, high, 0, low);
  crimson.addColorStop(0, '#bf2a49');
  crimson.addColorStop(0.5, CRIMSON);
  crimson.addColorStop(1, DEEP_CRIMSON);
  ctx.fillStyle = crimson;
  ctx.fillRect(0, low, length, high - low);

  /** A torn edge running up the bus, `s` back at the bottom. */
  const torn = (s: number, seed: number, by: number): [number, number][] =>
    Array.from({ length: 34 }, (_, i) => { const y = low + ((high - low) * i) / 33; return [s + (y - low) * RAKE + (noise(y * 4.5 + seed, seed * 3.7) - 0.5) * by, y]; });
  const trace = (points: readonly (readonly [number, number])[]) => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

  // The fur, from just behind the front corner back to the claw marks, over the crimson.
  ctx.save();
  const front = Array.from({ length: 20 }, (_, i): [number, number] => { const y = low + ((high - low) * i) / 19; return [0.42 + THREE.MathUtils.smoothstep(y, 2.3, high) * 0.75 + (noise(y * 5, 2) - 0.5) * 0.16, y]; });
  trace([...front, ...torn(FUR_ENDS, 5, 0.3).reverse()]);
  ctx.clip();
  // (A picture is drawn top down, so it's turned the right way up here.)
  ctx.translate(0, high);
  ctx.scale(1, -1);
  ctx.drawImage(fur, 0, 0, length, high - low);
  ctx.restore();
  paintFace(ctx);

  for (const [i, [s, wide, colour]] of CLAWS.entries()) {
    const thin = (y: number) => wide * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - low) / (high - low))) ** 0.8));
    const left = torn(s, 11 + i * 7, 0.2), right = torn(s, 14 + i * 7, 0.2).map(([x, y]): [number, number] => [x + thin(y), y]);
    trace([...left, ...right.reverse()]);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

/** The eyes, nose, mouth and whiskers. */
function paintFace(ctx: Ctx): void {
  const dark = '#1d110c';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(FACE + side * EYE.out, EYE.y);
    // Drawn as the eye behind the nose; the other is its mirror image. The inner corner dips towards the nose.
    ctx.scale(side, 1);
    ctx.rotate(0.2);
    const almond = (w: number, h: number) => { ctx.beginPath(); ctx.moveTo(-w, -0.04); ctx.quadraticCurveTo(-w * 0.1, h * 1.9, w, 0.03); ctx.quadraticCurveTo(w * 0.1, -h * 1.7, -w, -0.04); ctx.closePath(); };
    ctx.fillStyle = dark; almond(0.46, 0.21); ctx.fill();
    almond(0.33, 0.135); ctx.fillStyle = '#e9e44e'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#7fae2c'; ctx.beginPath(); ctx.arc(0, 0.03, 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9d93c'; ctx.beginPath(); ctx.arc(0.02, -0.03, 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0.04, 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(0.07, 0.1, 0.032, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }
  // The nose, a soft triangle, and the mouth curving away under it.
  const nose = (scale: number, colour: string, dy = 0) => {
    ctx.save(); ctx.translate(FACE, 1.42 + dy); ctx.scale(scale, scale);
    ctx.beginPath(); ctx.moveTo(-0.33, 0.1); ctx.quadraticCurveTo(0, 0.24, 0.33, 0.1); ctx.quadraticCurveTo(0.26, -0.12, 0, -0.24); ctx.quadraticCurveTo(-0.26, -0.12, -0.33, 0.1); ctx.closePath();
    ctx.fillStyle = colour; ctx.fill(); ctx.restore();
  };
  nose(1.12, dark);
  nose(0.86, '#8c4a3c', 0.015);
  nose(0.5, '#b8705a', 0.06);
  ctx.strokeStyle = dark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.moveTo(FACE, 1.2); ctx.lineTo(FACE, 0.92); ctx.stroke();
  ctx.lineWidth = 0.07;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(FACE, 0.92); ctx.quadraticCurveTo(FACE + side * 0.3, 0.62, FACE + side * 0.85, 0.84); ctx.stroke();
    ctx.fillStyle = dark;
    for (const [out, y] of [[0.35, 1.12], [0.52, 1.16], [0.68, 1.12], [0.4, 0.98], [0.58, 1.0]]) { ctx.beginPath(); ctx.arc(FACE + side * out, y, 0.022, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 0.022;
  for (const side of [-1, 1]) for (const [y, reach, rise] of [[1.16, 1.7, 0.34], [1.1, 1.85, 0.08], [1.02, 1.75, -0.2], [0.96, 1.5, -0.38]]) {
    ctx.beginPath(); ctx.moveTo(FACE + side * 0.5, y); ctx.quadraticCurveTo(FACE + side * reach * 0.6, y + rise * 0.9 + 0.1, FACE + side * reach, y + rise); ctx.stroke();
  }
}

/** The lettering, rising a little to the back: `middle` is how far along its canvas it's centred. */
function paintLetters(ctx: Ctx, middle: number, tilt: number): void {
  ctx.save();
  ctx.translate(middle, 1.86);
  ctx.rotate(tilt);
  ctx.transform(1, 0, 0.16, 1, 0, 0);
  ctx.scale(1, -1);
  ctx.font = "800 1.12px Sansita, Georgia, serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wide = ctx.measureText('Go Cougs!').width, fit = 3.55 / wide;
  ctx.scale(fit, Math.max(fit, 0.86));
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.13;
  ctx.strokeStyle = '#4c0a16';
  ctx.strokeText('Go Cougs!', 0.03, 0.04);
  ctx.fillStyle = '#fffaf0';
  ctx.fillText('Go Cougs!', 0, 0);
  ctx.restore();
}

/** Where the destination sign's face is on a bus facing north: its middle, and its size (metres). */
export interface SignPlace { y: number; z: number; wide: number; high: number }

/** Each route's sign, once made: every bus on the route shares it. */
const signs = new Map<string, THREE.Mesh>();

/** A destination sign showing `name` in red lights, like the real buses', lit by day and by night. */
export function routeSign(name: string, { y, z, wide, high }: SignPlace): THREE.Mesh {
  let sign = signs.get(name);
  if (!sign) {
    const dots = 14, across = Math.round((dots * wide) / high), dot = 8;
    // The name written small, then each dot of it drawn as a round light.
    const small = document.createElement('canvas');
    small.width = across;
    small.height = dots;
    const write = small.getContext('2d', { willReadFrequently: true })!;
    write.fillStyle = '#ffffff';
    write.font = 'bold 13px "Alegreya Sans", system-ui, sans-serif';
    write.textAlign = 'center';
    write.textBaseline = 'middle';
    write.fillText(name.toUpperCase(), across / 2, dots / 2 + 1, across - 2);
    const lit = write.getImageData(0, 0, across, dots).data;
    const canvas = document.createElement('canvas');
    canvas.width = across * dot;
    canvas.height = dots * dot;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#170a0b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let j = 0; j < dots; j++) for (let i = 0; i < across; i++) {
      const on = lit[(j * across + i) * 4 + 3] / 255;
      if (on < 0.25) continue;
      ctx.fillStyle = `rgba(255, 74, 48, ${Math.min(1, on * 1.3)})`;
      ctx.beginPath();
      ctx.arc((i + 0.5) * dot, (j + 0.5) * dot, dot * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const shape = new THREE.PlaneGeometry(wide, high).rotateY(Math.PI).translate(0, y, z);
    sign = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map }));
    sign.name = 'route-sign';
    sign.userData.shared = true;
    signs.set(name, sign);
  }
  const copy = sign.clone();
  copy.userData.shared = true;
  return copy;
}

/** Paints the cougar on both sides, `width` pixels across. */
export async function paintWrap(width: number): Promise<Painting> {
  // The lettering here, and the route signs'.
  await Promise.all(['800 40px Sansita', 'bold 13px "Alegreya Sans"'].map((font) => document.fonts.load(font))).catch(() => undefined);
  const { length, low, high } = WRAP, noise = noiseTable();
  const fur = furPicture(width >> 1, Math.round(((high - low) * width) / length) >> 1, noise);
  return {
    sides: bothSides(width, (ctx, right) => {
      ctx.save();
      // On the right side the front of the bus is at the right; the lettering still reads the right way.
      if (right) { ctx.translate(length, 0); ctx.scale(-1, 1); }
      paintSide(ctx, fur, noise);
      ctx.restore();
      paintLetters(ctx, right ? length - 7.98 : 7.98, 0.05);
    }),
  };
}

/** A picture of both sides, the bus's left on the top half and its right on the bottom, each painted in metres with `y` up from the road. */
export function bothSides(width: number, paint: (ctx: Ctx, right: boolean) => void): THREE.CanvasTexture {
  const { length, low, high } = WRAP;
  const perMetre = width / length, tall = Math.round((high - low) * perMetre);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = tall * 2;
  const ctx = canvas.getContext('2d')!;
  for (const right of [false, true]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, right ? tall : 0, width, tall);
    ctx.clip();
    ctx.translate(0, (right ? 2 * tall : tall) + low * perMetre);
    ctx.scale(perMetre, -perMetre);
    paint(ctx, right);
    ctx.restore();
  }
  return pictureOf(canvas);
}

/** A canvas as a picture to lay on a bus. */
export function pictureOf(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The fur in flat tones with crisp edges, like a printed poster. */
function furPicture(width: number, tall: number, noise: (x: number, y: number) => number): HTMLCanvasElement {
  const { length, low, high } = WRAP;
  // The lightness is worked out coarsely, then smoothed in between, which keeps it quick on phones.
  const step = 4, cols = Math.ceil(width / step) + 2, rows = Math.ceil(tall / step) + 2;
  const coarse = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) coarse[j * cols + i] = furLight((i * step * length) / width, high - (j * step * (high - low)) / tall, noise);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = tall;
  const ctx = canvas.getContext('2d')!, image = ctx.createImageData(width, tall);
  const tones = FUR.map(([from, colour]) => ({ from, rgb: [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16)) }));
  for (let y = 0; y < tall; y++) {
    const j = Math.floor(y / step), v = y / step - j;
    for (let x = 0; x < width; x++) {
      const i = Math.floor(x / step), u = x / step - i, at = j * cols + i;
      const light = (coarse[at] * (1 - u) + coarse[at + 1] * u) * (1 - v) + (coarse[at + cols] * (1 - u) + coarse[at + cols + 1] * u) * v;
      let tone = tones[0];
      for (const next of tones) if (light >= next.from) tone = next;
      image.data.set([tone.rgb[0], tone.rgb[1], tone.rgb[2], 255], (y * width + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Lays the painting on a bus's body, by where each spot is on the bus (facing north, -z), so the
 * ends take the colours at the picture's edges, unless the front has a picture of its own. With `glass`, it's laid thinly over the
 * windows whose corners are marked `film`, as on the real bus, where you can see out through it; corners
 * marked 1 are the body itself. A bus that dents, or faces another way, carries each spot's place on the
 * undented bus in `wrapAt`: say so with `placed`.
 */
export function wearWrap(material: THREE.Material, { sides, nose }: Painting, glass: boolean, placed = false): void {
  const { length, low, high } = WRAP;
  patchShader(material, `bus-wrap${glass ? '-glass' : ''}${nose ? '-nose' : ''}${placed ? '-placed' : ''}`, (shader) => {
    shader.uniforms.uWrap = { value: sides };
    if (nose) shader.uniforms.uNose = { value: nose.map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWrapAt;${placed ? '\nattribute vec3 wrapAt;' : ''}${glass ? '\nattribute float film;\nvarying float vFilm;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWrapAt = ${placed ? 'wrapAt' : 'position'};${glass ? '\nvFilm = film;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uWrap;
${nose ? 'uniform sampler2D uNose;' : ''}
varying vec3 vWrapAt;
${glass ? 'varying float vFilm;\nvec3 filmed;\nfloat filmOver;\n#define BUS_FILM mix(vec3(1.0), filmed * 1.6 + 0.1, filmOver)' : ''}
vec3 busWrap() {
  vec2 at = vec2(clamp(vWrapAt.z / ${length.toFixed(1)} + 0.5, 0.004, 0.996), clamp((vWrapAt.y - ${low.toFixed(2)}) / ${(high - low).toFixed(2)}, 0.004, 0.996) * 0.5);
  // How fast it changes, from the place itself, so the jump between the two sides doesn't blur it.
  vec2 dx = dFdx(at), dy = dFdy(at);
${nose ? `  // The front, from halfway round its corners. It leans back a little.
  vec2 front = vec2(0.5 - vWrapAt.x / ${(nose.half * 2).toFixed(2)}, at.y * 2.0), fx = dFdx(front), fy = dFdy(front);
  if (-vWrapAt.z > 4.93 - 0.06 * vWrapAt.y) return textureGrad(uNose, front, fx, fy).rgb;` : ''}
  bool left = vWrapAt.x < 0.0;
  if (!left) { at.x = 1.0 - at.x; dx.x = -dx.x; dy.x = -dy.x; }
  else at.y += 0.5;
  return textureGrad(uWrap, at, dx, dy).rgb;
}`)
      .replace('#include <color_fragment>', glass
        ? '#include <color_fragment>\nfilmed = busWrap();\n// The white lettering shows strongest.\nfilmOver = vFilm > 0.01 ? mix(vFilm, 0.9, smoothstep(0.6, 0.8, min(filmed.r, min(filmed.g, filmed.b)))) : 0.0;\ndiffuseColor.rgb = vFilm > 0.99 ? diffuseColor.rgb * filmed : mix(diffuseColor.rgb, filmed, filmOver);'
        : '#include <color_fragment>\ndiffuseColor.rgb *= busWrap();');
  });
}
