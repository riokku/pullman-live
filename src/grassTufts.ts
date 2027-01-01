import * as THREE from 'three';
import type { PavedGround } from './pavedGround';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import type { Terrain } from './terrain';
import { WIND_UNIFORMS } from './treeSway';

/**
 * Tufts of grass standing up from the lawns near the camera (decision 0178).
 *
 * They're drawn with the ground's own painted material, each with the ground's colour, slope and
 * light at its foot, so they match the lawn in every season and vanish into it where they end.
 * Only green ground grows them, the same test the seasons use, and nothing paved does.
 *
 * The ground round the camera is a square of tiles. As the camera moves, the tiles left behind are
 * filled again in front of it, so only a few change at a time, and each spot always grows the same tufts.
 */

/** Size of a tile (m). */
const TILE = 8;
/** Blades in a tuft. */
const BLADES = 8;
/** Time a frame spends marking out what's paved, until that's done: this share of it, within these limits (ms). */
const MARKING = { share: 0.15, least: 4, most: 30 };
/** Tiles filled in one frame at most, so arriving somewhere new doesn't stutter. */
const TILES_A_FRAME = 10;

export interface TuftDetail {
  /** How far from the camera grass is drawn (m). */
  reach: number;
  /** Tufts along each side of a tile. */
  across: number;
}

/** One tuft, a unit tall: blades fanning out from its foot, darker at the bottom and lighter at the tips. */
export function tuftShape(): THREE.BufferGeometry {
  const rand = seededRandom(178);
  const positions: number[] = [], colours: number[] = [], index: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    const turn = ((b + rand() * 0.7) / BLADES) * Math.PI * 2, out = [Math.cos(turn), Math.sin(turn)];
    const lean = 0.3 + rand() * 0.55, tall = 0.65 + rand() * 0.35, wide = 0.085 + rand() * 0.055, start = positions.length / 3;
    // Two corners at the foot, two half way up and one at the tip, curving outwards.
    for (const [up, side] of [[0, -1], [0, 1], [0.55, -0.75], [0.55, 0.75], [1, 0]]) {
      const reach = 0.1 + lean * up * up;
      positions.push(out[0] * reach - out[1] * side * wide, up * tall, out[1] * reach + out[0] * side * wide);
      const light = 0.68 + 0.6 * up;
      colours.push(light, light, light * (1 - 0.08 * up));
    }
    index.push(...[0, 1, 2, 2, 1, 3, 2, 3, 4].map((i) => start + i));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.setIndex(index);
  return shape;
}

export class GrassTufts {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshLambertMaterial>;
  /** Snow buries the grass. */
  buried = false;
  private readonly tilesAcross: number;
  private readonly perTile: number;
  /** The tile each slot holds, as "x,z". */
  private readonly held: string[];
  private laid = -1;
  private lastFrame = 0;
  private readonly foot: THREE.InstancedBufferAttribute;
  private readonly tuft: THREE.InstancedBufferAttribute;
  private readonly slope: THREE.InstancedBufferAttribute;
  private readonly spot: THREE.InstancedBufferAttribute;
  private readonly hollow: THREE.InstancedBufferAttribute;
  private readonly groundSlope: THREE.BufferAttribute;
  private readonly groundHollow: THREE.BufferAttribute;

  /**
   * @param ground the ground's mesh, with everything already painted on its material but the lamplight
   * @param tallness how many times taller than a lawn the grass is left to grow at a point (under woods or on the wild slopes, say)
   */
  constructor(
    private readonly terrain: Pick<Terrain, 'heightAt' | 'minX' | 'minZ' | 'maxX' | 'maxZ' | 'step' | 'cols' | 'rows'>,
    ground: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>,
    private readonly paved: PavedGround,
    private readonly tallness: (x: number, z: number) => number,
    private readonly detail: TuftDetail,
  ) {
    this.groundSlope = ground.geometry.getAttribute('normal') as THREE.BufferAttribute;
    this.groundHollow = ground.geometry.getAttribute('aHollow') as THREE.BufferAttribute;
    this.tilesAcross = Math.ceil((detail.reach * 2) / TILE) + 1;
    this.perTile = detail.across ** 2;
    this.held = new Array<string>(this.tilesAcross ** 2).fill('');
    const shape = new THREE.InstancedBufferGeometry();
    const blades = tuftShape();
    shape.setIndex(blades.index);
    for (const name of ['position', 'color']) shape.setAttribute(name, blades.getAttribute(name));
    const count = this.perTile * this.held.length;
    const each = (name: string, size: number) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      shape.setAttribute(name, attribute);
      return attribute;
    };
    this.foot = each('aFoot', 3);
    this.tuft = each('aTuft', 3); // turn, height (0 for none), how far out it's drawn
    // Named as the ground's own, so its painting reads them without a change.
    this.slope = each('normal', 3);
    this.spot = each('uv', 2);
    this.hollow = each('aHollow', 1);
    shape.instanceCount = count;
    this.mesh = new THREE.Mesh(shape, tuftMaterial(ground.material, detail.reach));
    this.mesh.name = 'grass-tufts';
    this.mesh.frustumCulled = false; // always round the camera
    this.mesh.raycast = () => {}; // never picked by taps or clicks
    this.mesh.visible = false;
  }

  /** Call every frame. */
  update(camera: THREE.Vector3): void {
    const { terrain, tilesAcross } = this;
    // No grass until everything laid on the ground is marked, or it would show through a driveway for a moment.
    const now = performance.now(), frame = now - this.lastFrame;
    this.lastFrame = now;
    if (!this.paved.work(THREE.MathUtils.clamp(frame * MARKING.share, MARKING.least, MARKING.most))) {
      this.mesh.visible = false;
      return;
    }
    if (this.laid !== this.paved.version) {
      this.held.fill('');
      this.laid = this.paved.version;
    }
    this.mesh.visible = !this.buried && camera.y - terrain.heightAt(camera.x, camera.z) < this.detail.reach;
    if (!this.mesh.visible) return;
    let filled = 0;
    const firstX = Math.round(camera.x / TILE - tilesAcross / 2), firstZ = Math.round(camera.z / TILE - tilesAcross / 2);
    for (let tz = firstZ; tz < firstZ + tilesAcross; tz++) {
      for (let tx = firstX; tx < firstX + tilesAcross; tx++) {
        const slot = THREE.MathUtils.euclideanModulo(tz, tilesAcross) * tilesAcross + THREE.MathUtils.euclideanModulo(tx, tilesAcross);
        const tile = `${tx},${tz}`;
        if (this.held[slot] === tile) continue;
        this.held[slot] = tile;
        this.fill(slot, tx, tz);
        if (++filled === TILES_A_FRAME) return;
      }
    }
  }

  private fill(slot: number, tx: number, tz: number): void {
    const { terrain, detail: { across } } = this;
    const rand = seededRandom((Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663)) >>> 0);
    const start = slot * this.perTile, gap = TILE / across;
    for (let k = 0; k < this.perTile; k++) {
      const x = tx * TILE + ((k % across) + rand()) * gap, z = tz * TILE + (Math.floor(k / across) + rand()) * gap;
      const turn = rand() * Math.PI * 2, size = rand(), out = 0.45 + 0.55 * rand(), i = start + k;
      if (this.paved.covers(x, z)) {
        this.tuft.setXYZ(i, 0, 0, 0);
        continue;
      }
      // Long and short in soft drifts a few metres across, as a lawn is a week after mowing.
      const drift = 0.5 + 0.25 * (Math.sin(x * 0.31 + z * 0.17) + Math.sin(z * 0.43 - x * 0.12));
      const height = (0.13 + 0.1 * size + 0.13 * drift) * this.tallness(x, z);
      this.foot.setXYZ(i, x, terrain.heightAt(x, z), z);
      this.tuft.setXYZ(i, turn, height, out);
      this.spot.setXY(i, (x - terrain.minX) / (terrain.maxX - terrain.minX), 1 - (z - terrain.minZ) / (terrain.maxZ - terrain.minZ));
      this.slope.setXYZ(i, this.blend(this.groundSlope, 0, x, z), this.blend(this.groundSlope, 1, x, z), this.blend(this.groundSlope, 2, x, z));
      this.hollow.setX(i, this.blend(this.groundHollow, 0, x, z));
    }
    for (const attribute of [this.foot, this.tuft, this.slope, this.spot, this.hollow]) {
      attribute.addUpdateRange(start * attribute.itemSize, this.perTile * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  /** The ground's own value at a point, blended from the four corners of its grid square. */
  private blend(from: THREE.BufferAttribute, part: number, x: number, z: number): number {
    const { minX, minZ, step, cols, rows } = this.terrain;
    const fx = THREE.MathUtils.clamp((x - minX) / step, 0, cols - 1.001), fz = THREE.MathUtils.clamp((z - minZ) / step, 0, rows - 1.001);
    const c = Math.floor(fx), r = Math.floor(fz), i = r * cols + c, tx = fx - c, tz = fz - r;
    return (from.getComponent(i, part) * (1 - tx) + from.getComponent(i + 1, part) * tx) * (1 - tz)
      + (from.getComponent(i + cols, part) * (1 - tx) + from.getComponent(i + cols + 1, part) * tx) * tz;
  }
}

/** The ground's painted material, standing up as tufts and swaying in the wind. */
function tuftMaterial(ground: THREE.MeshLambertMaterial, reach: number): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ map: ground.map, vertexColors: true, side: THREE.DoubleSide });
  // Everything painted on the ground so far: the seasons, the grass, the hills and the soft shadows.
  material.onBeforeCompile = ground.onBeforeCompile;
  material.customProgramCacheKey = ground.customProgramCacheKey;
  patchShader(material, 'grass-tufts', (shader) => {
    // The ground's painted flowers stay on the ground: on a blade they'd be white scraps.
    Object.assign(shader.uniforms, WIND_UNIFORMS, { uGrassFlowers: { value: 0 }, uWildBlooms: { value: 0 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aFoot;
attribute vec3 aTuft;
uniform sampler2D map;
uniform float uWindStrength;
uniform vec2 uWindDir;
uniform float uWindTime;`)
      .replace('#include <begin_vertex>', `vec3 transformed;
{
  // Only green ground grows grass (the same test the seasons use).
  vec3 lawn = texture2D(map, uv).rgb;
  float green = smoothstep(0.35, 0.75, (lawn.g - max(lawn.r, lawn.b)) * 7.0);
  // Tufts shrink into the lawn with distance, some sooner than others, so there's no edge to see.
  float gone = ${reach.toFixed(1)} * aTuft.z;
  float size = aTuft.y * green * (1.0 - smoothstep(gone * 0.55, gone, distance(cameraPosition, aFoot)));
  float c = cos(aTuft.x), s = sin(aTuft.x);
  vec3 blade = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c) * size;
  float wave = dot(aFoot.xz, uWindDir) * 0.35;
  float gust = 0.6 + 0.4 * sin(uWindTime * 1.7 - wave) + 0.25 * sin(uWindTime * 4.1 + aFoot.x * 1.3 + aFoot.z * 0.9);
  blade.xz += uWindDir * (uWindStrength * gust * 0.45 * position.y * position.y * size);
  transformed = aFoot + blade;
}`);
    // Both sides of a blade are lit as the ground it stands on is.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  });
  return material;
}
