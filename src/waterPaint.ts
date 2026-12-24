import * as THREE from 'three';
import { DETAIL_TIME } from './details';
import { PALETTE } from './palette';
import { SNOW_UNIFORM, type Season } from './seasons';
import { patchShader } from './shaderPatch';
import { WATER_LIGHT, WATER_LIGHT_GLSL } from './waterLight';

/** How fast the streams run (m/s). */
const FLOW_SPEED = 0.55;

/** What the banks look like mirrored in the water through the year: willow and grass, then its bare red stems. */
const MIRRORED_BANK: Record<Season, string> = { spring: '#55753a', summer: '#40602f', fall: '#8a6a24', winter: '#5c463a' };
const BANK_COLOUR = { value: new THREE.Color(MIRRORED_BANK.summer) };

/** Colours what the banks mirror in the water for the season. */
export function setMirroredBank(season: Season): void {
  BANK_COLOUR.value.set(MIRRORED_BANK[season]);
}

/**
 * The painted water of the river, creeks and ponds (decision 0241). Its vertices carry:
 * - `aFlow`: on a stream, how far across from its middle (+ to the right looking downstream) and how far
 *   along it, downstream; on a pond, how far from its shore, and 0 (m)
 * - `aHalf`: half a stream's width (m); 0 on a pond
 * - `aDown`: which way is downstream (east, south)
 * - `aFall`: how steeply the stream runs here (m down per m along)
 *
 * `rich` adds the stones of the bed and the net of sunlight on them; phones go without.
 */
export function waterPaint(rich: boolean): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  if (rich) material.defines = { ...material.defines, RICH_WATER: '' };
  const colour = (c: string) => ({ value: new THREE.Color(c) });
  const uniforms = {
    uDetailTime: DETAIL_TIME, uSnow: SNOW_UNIFORM, uFlowSpeed: { value: FLOW_SPEED }, uBank: BANK_COLOUR,
    uDeep: colour(PALETTE.waterDeep), uMid: colour(PALETTE.waterMid), uShallow: colour(PALETTE.waterShallow),
    uIce: colour('#d3dde2'), uIceDeep: colour('#8697a0'),
  };
  patchShader(material, rich ? 'water-rich' : 'water', (shader) => {
    Object.assign(shader.uniforms, uniforms, WATER_LIGHT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aFlow;
attribute vec2 aDown;
attribute float aHalf;
attribute float aFall;
varying vec2 vFlow;
varying vec2 vDown;
varying float vHalf;
varying float vFall;
varying vec3 vWaterWorld;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vFlow = aFlow;
vDown = aDown;
vHalf = aHalf;
vFall = aFall;
vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${WATER_LIGHT_GLSL}${PAINT_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 waterSheenAdd = vec3(0.0);\n${PAINT_MAIN}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += waterSheenAdd;');
  });
  return material;
}

const PAINT_GLSL = `
varying vec2 vFlow;
varying vec2 vDown;
varying float vHalf;
varying float vFall;
varying vec3 vWaterWorld;
uniform float uDetailTime;
uniform float uSnow;
uniform float uFlowSpeed;
uniform vec3 uBank;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uShallow;
uniform vec3 uIce;
uniform vec3 uIceDeep;
/** Height of a stream's ripples: long along the flow, with finer ones riding on them that cross it. */
float streamRipples(vec2 q, float t) {
  return rippleNoise(vec2(q.x * 1.1 + 0.25 * q.y, q.y * 0.5)) * 0.62
       + rippleNoise(vec2(q.x * 2.6 - 0.5 * q.y + t * 0.25, q.y * 1.5 + 9.1)) * 0.28
       + rippleNoise(vec2(q.x * 5.3 + t * 0.4, q.y * 3.7 + 4.7)) * 0.10;
}
/** Height of a pond's ripples: wavelets the breeze pushes one way, crossed by others. */
float pondRipples(vec2 p, float t) {
  return rippleNoise(p * vec2(0.55, 1.3) + vec2(t * 0.10, t * 0.34)) * 0.6
       + rippleNoise(p.yx * vec2(1.1, 2.3) + vec2(-t * 0.22, t * 0.31)) * 0.3
       + rippleNoise(p * 4.3 - t * 0.5) * 0.1;
}
/** Rings where drops land: slopes to add to the ripples (east, south) and a light rim. */
vec3 rainRings(vec2 p, float t) {
  vec3 sum = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    vec2 q = p * (layer == 0 ? 1.15 : 1.7) + float(layer) * 5.3;
    vec2 cell = floor(q);
    float when = t * 0.9 + rippleHash(cell + 3.7) * 7.0;
    float age = fract(when);
    vec2 centre = 0.5 + 0.36 * (vec2(rippleHash(cell + floor(when) * 1.7), rippleHash(cell.yx + floor(when) * 2.3 + 8.1)) - 0.5);
    vec2 off = fract(q) - centre;
    float r = length(off);
    float ring = exp(-pow((r - age * 0.38) * 22.0, 2.0)) * (1.0 - age);
    sum += vec3(off / max(r, 0.01) * ring, ring);
  }
  return sum;
}
#ifdef RICH_WATER
/** Rounded stones on the bed at p (m): how light each is (r) and how near its edge (g, 0 in the gaps). */
vec2 bedStones(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float first = 9.0, second = 9.0, shade = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 cell = vec2(float(x), float(y));
    vec2 at = cell + 0.15 + 0.7 * vec2(rippleHash(i + cell), rippleHash((i + cell).yx + 5.2)) - f;
    float d = dot(at, at);
    if (d < first) { second = first; first = d; shade = rippleHash(i + cell + 11.3); }
    else second = min(second, d);
  }
  return vec2(shade, smoothstep(0.02, 0.22, sqrt(second) - sqrt(first)));
}
/** The bright net the sun throws through ripples onto a shallow bed. */
float sunNet(vec2 p, float t) {
  float a = rippleNoise(p * 2.7 + vec2(t * 0.35, t * 0.2)), b = rippleNoise(p * 3.4 - vec2(t * 0.25, -t * 0.3) + 6.2);
  return pow(1.0 - abs(a - b), 14.0) * smoothstep(0.25, 0.6, rippleNoise(p * 0.5 + t * 0.05));
}
#endif
`;

const PAINT_MAIN = `{
  vec2 spot = vWaterWorld.xz;
  float t = uDetailTime;
  bool stream = vHalf > 0.0;
  vec3 view = normalize(vWaterWorld - cameraPosition);
  // Fine detail fades out far off, where it would only flicker.
  float grain = fwidth(spot.x) + fwidth(spot.y);
  float near = 1.0 - smoothstep(0.3, 1.1, grain);
  vec2 down = stream ? normalize(vDown + 1e-5) : vec2(0.0, 1.0);
  vec2 right = vec2(-down.y, down.x);

  // The ripples' slopes, along the water's own directions, so they run on smoothly round a bend.
  vec2 q = stream ? vec2(vFlow.x, vFlow.y - t * uFlowSpeed) : spot;
  float steep = stream ? smoothstep(0.035, 0.11, vFall) : 0.0;
  const float E = 0.14;
  float h, hx, hy;
  if (stream) { h = streamRipples(q, t); hx = streamRipples(q + vec2(E, 0.0), t); hy = streamRipples(q + vec2(0.0, E), t); }
  else { h = pondRipples(q, t); hx = pondRipples(q + vec2(E, 0.0), t); hy = pondRipples(q + vec2(0.0, E), t); }
  // Breezes ruffle a pond in patches and leave it glassy between them.
  float breeze = stream ? 1.0 : 0.25 + 0.9 * smoothstep(0.42, 0.68, rippleNoise(spot * 0.055 + vec2(t * 0.03, t * 0.05)));
  vec2 slope = vec2(hx - h, hy - h) / E * (stream ? 0.24 + 0.3 * steep : 0.15 * breeze) * (0.12 + 0.88 * near);
  vec2 slopeWorld = stream ? right * slope.x + down * slope.y : slope;
  float rim = 0.0;
  if (uRain > 0.01 && near > 0.01) {
    vec3 rings = rainRings(spot, t) * uRain * near;
    slopeWorld += rings.xy * 0.5;
    rim = rings.z;
  }
  vec3 n = normalize(vec3(-slopeWorld.x, 1.0, -slopeWorld.y));

  // How deep it is, 0 at the edge to 1: the edge wanders, and a stream has deep pools and shallow runs.
  float shore = stream ? vHalf - abs(vFlow.x) : vFlow.x;
  float wander = rippleNoise(stream ? vec2(vFlow.y * 0.55, sign(vFlow.x) * 7.0) : spot * 0.5);
  float inset = stream ? min(vHalf * 0.24, 0.55) * wander : 0.5 * wander;
  float reach = stream ? vHalf * 0.8 : 5.0;
  float depth = clamp((shore - inset) / reach, 0.0, 1.0);
  float pool = stream ? rippleNoise(vec2(vFlow.x * 0.16 + 3.0, vFlow.y * 0.045)) : rippleNoise(spot * 0.07);
  float body = clamp(depth * (0.72 + 0.6 * pool) - 0.35 * steep, 0.0, 1.0);

  // The water's own colour: silty and clear at the edge, green, then dark in the pools, in broad brush strokes.
  vec3 bed = uShallow;
  float net = 0.0;
  #ifdef RICH_WATER
  if (near > 0.02 && body < 0.8) {
    vec2 through = spot + n.xz * (0.25 + 0.5 * body);
    vec2 stones = bedStones(through * 2.3);
    vec3 stone = mix(uShallow * 0.62, uShallow * 1.28, stones.x) * mix(0.55, 1.0, stones.y);
    bed = mix(bed, stone, 0.75 * near);
    float lit = clamp(dot(uSunGlint, vec3(0.34)), 0.0, 1.0);
    net = sunNet(through, t) * lit * near * (1.0 - smoothstep(0.35, 0.8, body));
  }
  #endif
  vec3 c = mix(bed, uMid, smoothstep(0.02, 0.34, body));
  c = mix(c, uDeep, smoothstep(0.3, 0.82, body));
  float stroke = rippleNoise(stream ? vec2(q.x * 0.8, q.y * 0.13) : spot * vec2(0.1, 0.3) + t * 0.03);
  c *= 0.88 + 0.24 * stroke;
  c += vec3(0.3, 0.31, 0.24) * net;
  // Light comes through the backs of the ripples.
  c += uMid * (h - 0.5) * 0.22 * near;

  // What it mirrors: the sky, but the brush on the bank where a line of sight bounces up into it.
  vec3 r = reflect(view, n);
  r.y = abs(r.y) + 0.001;
  float facing = clamp(dot(-view, n), 0.0, 1.0);
  float fresnel = clamp(0.035 + 0.965 * pow(1.0 - facing, 4.0), 0.0, 0.9);
  float level = length(r.xz), toBank;
  if (stream) {
    float side = dot(r.xz, right);
    toBank = (vHalf - vFlow.x * sign(side)) * level / max(abs(side), 0.08) + 0.6;
  } else toBank = 3.0 + vFlow.x * 1.6;
  float hit = r.y / level * toBank;
  vec2 where = spot + r.xz / level * toBank;
  float tall = (stream ? 0.7 + 3.1 * rippleNoise(where * 0.22) : 1.0 + 5.0 * rippleNoise(where * 0.09)) + (rippleNoise(where * 1.9) - 0.5) * 0.9;
  float bank = 1.0 - smoothstep(tall * 0.72, tall * 1.12, hit);
  float day = clamp(dot(uSkyHorizon, vec3(0.3, 0.55, 0.15)) * 1.15, 0.0, 1.0);
  vec3 sky = waterSkyAt(r) * mix(0.35, 1.0, smoothstep(0.03, 0.3, day));
  vec3 leaves = uBank * day * (0.62 + 0.75 * rippleNoise(where * 0.9)) * (0.7 + 0.5 * clamp(hit / tall, 0.0, 1.0));
  vec3 mirrored = mix(sky, leaves, bank * 0.9);

  // The sun (or moon) breaks into dabs on the ripples, with a scatter of tiny glints round it.
  float glow = max(dot(r, uSunDir), 0.0);
  float dab = smoothstep(0.25, 0.6, pow(glow, 260.0)) * 1.5;
  vec2 star = spot * 5.0;
  vec2 starCell = floor(star);
  float twinkle = rippleHash(starCell);
  vec2 starOff = abs(fract(star) - 0.5);
  float starShape = max(0.0, 1.0 - 9.0 * starOff.x * starOff.y * 9.0 - 2.4 * max(starOff.x, starOff.y));
  float glints = pow(glow, 14.0) * step(0.8, twinkle) * pow(0.5 + 0.5 * sin(t * (1.5 + 3.0 * twinkle) + twinkle * 97.0), 6.0) * starShape * near * 1.8;
  float open = 1.0 - bank * 0.85;

  // White water where it runs steeply, and a thin broken line of foam and light along the edge.
  float lace = rippleNoise(vec2(q.x * 2.3 + (rippleNoise(q * 0.7) - 0.5) * 2.2, q.y * 0.62)) * 0.66 + rippleNoise(vec2(q.x * 6.0, q.y * 2.1)) * 0.34;
  float foam = stream ? smoothstep(0.62 - 0.2 * steep, 0.8 - 0.14 * steep, lace) * (0.05 + 0.75 * steep) : 0.0;
  float line = smoothstep(0.02, 0.09, shore - inset) * (1.0 - smoothstep(0.1, 0.3, shore - inset));
  foam = max(foam, line * smoothstep(0.38, 0.7, rippleNoise(stream ? vec2(q.y * 1.3, 2.0) : spot * 1.2 + t * 0.12)) * 0.5 * near);
  c = mix(c, vec3(0.83, 0.87, 0.8), foam);

  float seen = fresnel * (1.0 - foam);
  c *= mix(1.0 - seen, 1.0, uSnow);
  waterSheenAdd = (mirrored * seen + uSunGlint * (dab + glints) * open + sky * rim * 0.25) * (1.0 - uSnow * 0.85);
  // Iced over at the edges in snowy weather.
  c = mix(c, mix(uIce, uIceDeep, smoothstep(0.25, 0.95, depth)), uSnow * 0.9);
  diffuseColor.rgb = c;
  // Clear at the very edge, where the wet bank shows through it.
  diffuseColor.a = smoothstep(0.0, 0.16, shore - inset) * mix(0.72 + 0.28 * smoothstep(0.0, 0.4, body), 1.0, max(uSnow, seen));
}`;
