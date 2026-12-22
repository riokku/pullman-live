import * as THREE from 'three';
import { seededRandom } from './random';
import { coloursAt, greyed, type ColourStops } from './skyColours';

/**
 * Soft painted clouds on the sky dome (decision 0187): cream where the sun
 * catches their tops, cool lilac underneath, with brushy edges. One small
 * picture of side-on clouds is painted in code when the map opens; the dome's
 * shader draws it twice, for big clouds overhead and small ones along the
 * horizon. The picture holds how deep inside a cloud each spot is rather than
 * the clouds themselves, so they swell and join as the sky clouds over.
 */

/** Cloud colours as the sun goes down: [sun altitude in degrees, lit tops, undersides]. */
const CLOUD_STOPS: ColourStops = [
  [-14, '#1d2744', '#111930'],
  [-7, '#3a4269', '#222a4e'],
  [-2, '#cb9197', '#6c5f90'],
  [3, '#ffdcae', '#bd8aa0'],
  [12, '#fff5df', '#a9b6d8'],
];

/** How deep inside a cloud a spot must be to show, under a clear sky and an overcast one. Lower means more cloud. */
const CLEAR_THRESHOLD = 0.25;
const OVERCAST_THRESHOLD = -0.8;
/** How gradually the clouds' edges fade in, under a clear sky and an overcast one. */
const CLEAR_EDGE = 0.16;
const OVERCAST_EDGE = 0.6;
/** How solid the clouds are under a clear sky and an overcast one. */
const CLEAR_OPACITY = 0.92;
const OVERCAST_OPACITY = 0.6;
/** How far the clouds take the grey sky's own colour when it is fully overcast (0 to 1). */
const OVERCAST_MERGE = 0.6;

/** How fast the big and the small clouds drift round the sky, in degrees a second. */
const DRIFT = { near: 0.07, far: 0.03 };
/** How many times the picture goes round the sky: more makes smaller clouds. */
const REPEATS = { near: 2, far: 5 };
/** How far above the horizon the bottom of each layer's picture sits, in degrees. */
const LIFT = { near: 4, far: 0.5 };

/** The painted picture, four times as wide as it is tall. It wraps round from side to side. */
export const PICTURE = { width: 1024, height: 256 };

/** How the clouds look right now. */
export interface CloudLook {
  /** the lit tops */
  light: THREE.Color;
  /** the undersides */
  shade: THREE.Color;
  threshold: number;
  /** how gradually the edges fade in */
  edge: number;
  opacity: number;
  /** how much brighter the clouds are near the sun, 0 to 1 */
  sunGlow: number;
}

export interface SkyNow {
  /** the sun's height above the horizon, in degrees */
  altitude: number;
  /** 0 clear to 1 overcast */
  cloudiness: number;
  /** 0 clear to 1 thick fog */
  haze: number;
  /** the sky's own colour overhead, already greyed by the weather */
  sky: THREE.Color;
}

export function newCloudLook(): CloudLook {
  return { light: new THREE.Color(), shade: new THREE.Color(), threshold: CLEAR_THRESHOLD, edge: CLEAR_EDGE, opacity: 0, sunGlow: 0 };
}

/** Works out the clouds for the time of day and the weather, into `look`. */
export function cloudLook({ altitude, cloudiness, haze, sky }: SkyNow, look: CloudLook): CloudLook {
  const { lerp, smoothstep } = THREE.MathUtils;
  const overcast = smoothstep(cloudiness, 0.5, 1);
  coloursAt(CLOUD_STOPS, altitude, look.light, look.shade);
  for (const colour of [look.light, look.shade]) {
    greyed(colour, overcast * 0.75, 0.95);
    colour.lerp(sky, overcast * OVERCAST_MERGE);
  }
  look.threshold = lerp(CLEAR_THRESHOLD, OVERCAST_THRESHOLD, cloudiness);
  look.edge = lerp(CLEAR_EDGE, OVERCAST_EDGE, overcast);
  // Thick fog hides the clouds altogether.
  look.opacity = lerp(CLEAR_OPACITY, OVERCAST_OPACITY, overcast) * (1 - smoothstep(haze, 0.2, 0.7));
  look.sunGlow = smoothstep(altitude, -6, 4) * (1 - overcast);
  return look;
}

/** How far round its picture a layer has drifted, 0 to 1. It goes by the real clock, so everyone sees the same sky. */
export function cloudDrift(seconds: number, layer: 'near' | 'far'): number {
  return ((seconds * DRIFT[layer] * REPEATS[layer]) / 360) % 1;
}

/** Smooth random hills from 0 to 1 that wrap round both ways; u and v run from 0 to 1. */
function wrappingNoise(rand: () => number, columns: number, rows: number): (u: number, v: number) => number {
  const values = Float32Array.from({ length: columns * rows }, rand);
  return (u, v) => {
    const x = u * columns, y = v * rows;
    const i = Math.floor(x), j = Math.floor(y);
    const fx = x - i, fy = y - j;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const left = i % columns, right = (i + 1) % columns, low = (j % rows) * columns, high = ((j + 1) % rows) * columns;
    const bottom = values[low + left] + (values[low + right] - values[low + left]) * sx;
    const top = values[high + left] + (values[high + right] - values[high + left]) * sx;
    return bottom + (top - bottom) * sy;
  };
}

interface Puff { x: number; y: number; radius: number; base: number; height: number; reluctance: number }

/** Where the clouds are, each a heap of round puffs on a flat base. Lengths are in picture heights. */
function placePuffs(rand: () => number): Puff[] {
  const clouds = 9;
  const puffs: Puff[] = [];
  for (let c = 0; c < clouds; c++) {
    // The order the clouds appear in is spread along the sky. The first three show even under a
    // clear sky; the rest wait for more cloud.
    const order = ((c * 4) % clouds) / (clouds - 1);
    const reluctance = order < 0.3 ? order * 0.5 : 0.95 + order * 0.3;
    const centre = ((c + 0.2 + rand() * 0.6) / clouds) * 4;
    const base = 0.14 + 0.34 * rand() ** 1.5;
    const size = 0.8 + rand() * 0.45;
    // The tallest part leans to one side, so no two clouds are the same heap.
    const peak = rand() * 0.9 - 0.45;
    const heap: { x: number; y: number; radius: number }[] = [];
    const body = 7;
    for (let p = 0; p < body; p++) {
      const across = ((p + rand() * 0.6 - 0.3) / (body - 1)) * 2 - 1;
      const rise = Math.max(0, 1 - ((across - peak) / 1.2) ** 2);
      const radius = (0.08 + 0.1 * rise + 0.04 * rand()) * size;
      const x = centre + across * 0.36 * size;
      const y = base + radius * 0.45 + rise * (0.02 + rand() * 0.07) * size;
      heap.push({ x, y, radius });
      // Smaller puffs bubble up along its crest.
      for (let small = 0; small < 2; small++) {
        const lean = (rand() - 0.5) * 2.2;
        const out = radius * (0.6 + rand() * 0.2);
        heap.push({ x: x + Math.sin(lean) * out, y: y + Math.cos(lean) * out, radius: radius * (0.3 + 0.2 * rise + rand() * 0.2) });
      }
    }
    const height = Math.max(...heap.map((p) => p.y + p.radius)) - base;
    for (const puff of heap) puffs.push({ ...puff, base, height, reluctance });
  }
  // From the back to the front: higher puffs are behind lower ones, and the clouds that show first are in front.
  return puffs.sort((a, b) => b.reluctance - a.reluctance || b.y - a.y);
}

/** How sharply neighbouring puffs join: lower melts them together more. Their light melts three times as far. */
const JOIN = 13.5;
/** How far in from a puff's edge its heart is, in picture heights: clouds shrink and swell by this much as the sky changes. */
const HEART = 0.17;
/** How strongly a puff's own round light shows against the soft light of the whole cloud (0 to 1). */
const BILLOW = 0.75;

/**
 * Paints the clouds: red is how deep inside a cloud each spot is (from -1 well
 * outside to 1 in the heart of one), green how much light it catches (0 the
 * underside, 1 the top) and blue the brush strokes.
 */
export function paintClouds(seed = 187): Uint8Array {
  const { width, height } = PICTURE;
  const { clamp, smoothstep } = THREE.MathUtils;
  const rand = seededRandom(seed);
  const puffs = placePuffs(rand);
  const wobbleX = wrappingNoise(rand, 40, 10), wobbleY = wrappingNoise(rand, 40, 10);
  const broad = wrappingNoise(rand, 40, 16), fine = wrappingNoise(rand, 120, 44);
  const size = width * height;
  const data = new Uint8Array(size * 4);
  const bentX = new Float32Array(size), bentY = new Float32Array(size);
  for (let row = 0, i = 0; row < height; row++) {
    for (let column = 0; column < width; column++, i++) {
      const u = column / width, v = row / height;
      const wide = broad(u, v), thin = fine(u, v);
      // Bend the round puffs, so they look dabbed on by hand.
      bentX[i] = (wobbleX(u, v) - 0.5) * 0.08 + (thin - 0.5) * 0.02;
      bentY[i] = (wobbleY(u, v) - 0.5) * 0.06 + (wide - 0.5) * 0.03;
      data[i * 4 + 2] = 255 * (wide * 0.55 + thin * 0.45);
      data[i * 4 + 3] = 255;
    }
  }
  // Every puff counts toward the spots around it, the nearest most, so puffs melt into each other without a crease.
  const total = new Float32Array(size).fill(Math.exp(-JOIN));
  const lightTotal = new Float32Array(size).fill(Math.exp(-JOIN / 3));
  const softLight = new Float32Array(size).fill(0.4 * Math.exp(-JOIN / 3));
  // On top of that each puff is dabbed over the ones behind it: a lit crown with a soft, curved edge.
  const billow = new Float32Array(size), dabbed = new Float32Array(size);
  for (const { x, y, radius, base, height: tall, reluctance } of puffs) {
    // As far out as the puff can still count for something, plus the bend.
    const reach = radius + HEART * Math.max(0, 1 - reluctance) + 0.06;
    const firstRow = Math.max(0, Math.floor((y - reach) * height)), lastRow = Math.min(height - 1, Math.ceil((y + reach) * height));
    const firstColumn = Math.floor((x - reach) * height), lastColumn = Math.ceil((x + reach) * height);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let c = firstColumn; c <= lastColumn; c++) {
        const i = row * width + ((c + width) % width);
        const dx = c / height + bentX[i] - x, above = row / height + bentY[i];
        const dy = above - y;
        const out = Math.sqrt(dx * dx + dy * dy);
        const up = clamp((above - base) / tall, 0, 1);
        const inside = Math.min(1, (radius - out) / HEART, (above - base) / 0.09) - reluctance;
        if (inside > -1) {
          const weight = Math.exp((JOIN / 3) * inside);
          total[i] += weight * weight * weight;
          lightTotal[i] += weight;
          softLight[i] += weight * (0.1 + 0.9 * up);
        }
        if (out >= radius) continue;
        const over = smoothstep(radius - out, 0, 0.03 + 0.25 * radius);
        billow[i] += (0.2 + 0.45 * (dy / radius) + 0.5 * up - billow[i]) * over;
        dabbed[i] += (1 - dabbed[i]) * over;
      }
    }
  }
  for (let i = 0; i < size; i++) {
    // Nothing reaches the picture's top or bottom edge, so no cloud is ever cut off straight.
    const v = Math.floor(i / width) / (height - 1);
    const edge = 1 - smoothstep(v, 0, 0.1) * (1 - smoothstep(v, 0.8, 1));
    const depth = Math.log(total[i]) / JOIN;
    data[i * 4] = 255 * clamp((depth - edge * 2) * 0.5 + 0.5, 0, 1);
    const soft = softLight[i] / lightTotal[i];
    // billow is already faded by dabbed, so this blends from the soft light to the puffs' own.
    data[i * 4 + 1] = 255 * clamp(soft * (1 - dabbed[i] * BILLOW) + billow[i] * BILLOW, 0, 1);
  }
  return data;
}

function cloudPicture(): THREE.DataTexture {
  const picture = new THREE.DataTexture(paintClouds(), PICTURE.width, PICTURE.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  picture.wrapS = THREE.RepeatWrapping;
  // It is always drawn bigger than it was painted, so it needs no smaller copies.
  picture.magFilter = picture.minFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

/** A layer's scale and offset from the dome's own coordinates (once round, and pole to pole) to the picture. */
function layerPlace(layer: 'near' | 'far'): THREE.Vector4 {
  const tall = 360 / REPEATS[layer] / 4;
  return new THREE.Vector4(REPEATS[layer], 180 / tall, 0, -(90 + LIFT[layer]) / tall);
}

/**
 * GLSL for the sky dome: `withClouds` paints the clouds over a sky colour. `dome` is the dome's texture
 * coordinate, `direction` the way we look and `horizon` the haze colour.
 */
export const CLOUD_GLSL = `
uniform sampler2D uClouds;
uniform vec4 uCloudNear;
uniform vec4 uCloudFar;
uniform vec3 uCloudLight;
uniform vec3 uCloudShade;
uniform float uCloudThreshold;
uniform float uCloudEdge;
uniform float uCloudOpacity;
uniform float uCloudSunGlow;
uniform vec3 uCloudSun;
vec4 cloudLayer(vec3 paint, float stroke, float glow) {
  // The strokes fray the edges and streak the light across the puffs.
  float cover = smoothstep(uCloudThreshold, uCloudThreshold + uCloudEdge, paint.r * 2.0 - 1.0 + stroke * 0.25);
  float lit = smoothstep(0.05, 0.9, paint.g + stroke * 0.3 + glow * 0.3);
  return vec4(mix(uCloudShade, uCloudLight, lit), cover);
}
vec3 withClouds(vec3 sky, vec3 horizon, vec2 dome, vec3 direction) {
  // Nothing below the horizon, and nothing to do in thick fog.
  if (direction.y <= 0.0 || uCloudOpacity < 0.01) return sky;
  float glow = pow(max(dot(direction, uCloudSun), 0.0), 6.0) * uCloudSunGlow;
  // Clouds sink into the haze near the horizon.
  float clear = smoothstep(0.01, 0.12, direction.y);
  vec3 farPaint = texture2D(uClouds, dome * uCloudFar.xy + uCloudFar.zw).rgb;
  vec4 far = cloudLayer(farPaint, farPaint.b - 0.5, glow);
  // The big clouds are drawn several times larger than they were painted, so they get finer strokes on top.
  vec2 at = dome * uCloudNear.xy + uCloudNear.zw;
  vec3 nearPaint = texture2D(uClouds, at).rgb;
  float fine = texture2D(uClouds, fract(at * vec2(3.0))).b;
  vec4 near = cloudLayer(nearPaint, nearPaint.b * 0.7 + fine * 0.45 - 0.575, glow);
  // The small clouds are further off, so they are paler.
  sky = mix(sky, mix(horizon, far.rgb, 0.45 + 0.35 * clear), far.a * clear * uCloudOpacity * 0.85);
  return mix(sky, mix(horizon, near.rgb, 0.4 + 0.6 * clear), near.a * clear * uCloudOpacity);
}
`;

/** The clouds' side of the sky dome's shader: add `uniforms` and `CLOUD_GLSL` to it, then keep them up to date. */
export class PaintedClouds {
  private readonly look = newCloudLook();
  private readonly near = layerPlace('near');
  private readonly far = layerPlace('far');
  private readonly still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  readonly uniforms = {
    uClouds: { value: cloudPicture() },
    uCloudNear: { value: this.near },
    uCloudFar: { value: this.far },
    uCloudLight: { value: this.look.light },
    uCloudShade: { value: this.look.shade },
    uCloudThreshold: { value: this.look.threshold },
    uCloudEdge: { value: this.look.edge },
    uCloudOpacity: { value: 0 },
    uCloudSunGlow: { value: 0 },
    uCloudSun: { value: new THREE.Vector3(0, 1, 0) },
  };

  /** Matches the clouds to the time of day and the weather. */
  update(now: SkyNow, sunDirection: THREE.Vector3): void {
    cloudLook(now, this.look);
    this.uniforms.uCloudThreshold.value = this.look.threshold;
    this.uniforms.uCloudEdge.value = this.look.edge;
    this.uniforms.uCloudOpacity.value = this.look.opacity;
    this.uniforms.uCloudSunGlow.value = this.look.sunGlow;
    this.uniforms.uCloudSun.value.copy(sunDirection);
  }

  /** Moves the clouds along: call each frame. They hang still when the device asks for less motion. */
  drift(): void {
    if (this.still?.matches) return;
    const seconds = Date.now() / 1000;
    this.near.z = cloudDrift(seconds, 'near');
    this.far.z = cloudDrift(seconds, 'far');
  }
}
