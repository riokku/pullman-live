import * as THREE from 'three';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { markBoughs } from './snowyBoughs';
import type { TreeKind } from './treeKinds';
import { swayFrom } from './treeSway';
import type { TreeShape } from './trees';

/**
 * Painted foliage for the trees near the camera (decision 0173). Small flat sprays, each
 * painted with leaves or needles, are laid over a tree's crown so it reads as foliage with a
 * ragged edge rather than as a few big facets:
 *
 * - maples, cottonwoods and poplars get sprays of leaves over their rounded masses;
 * - ponderosa pines get bursts of long needles over their tufts;
 * - spruces are built afresh as many tiers of drooping boughs round a dark middle.
 *
 * Each crown keeps the size and place of the shape it's made from. With distance the sprays
 * shrink away and the plain shape under them fills out, so by the time a tree swaps to its far
 * shape (`treeDetail.ts`) there is nothing left to notice.
 */

/** The painted sprays, side by side in one small picture. */
const TILES = { leaves: 0, needles: 1, bough: 2, willow: 3 } as const;
type Tile = keyof typeof TILES;
const TILE_COUNT = 4;
const TILE_SIZE = 128;

/** Sprays are full size up to `from` metres away, and gone by `gone` (before the far shapes take over). */
const FADE = { from: 260, gone: 600 };

/** How each kind's sprays look: how many (before `density`), how wide (m), and how far they tip up off the crown. */
const SPRAYS: Record<Exclude<TreeKind, 'spruce'>, { tile: Tile; count: number; size: number; tilt: number }> = {
  maple: { tile: 'leaves', count: 140, size: 2.1, tilt: 0.7 },
  cottonwood: { tile: 'leaves', count: 165, size: 2.8, tilt: 0.75 },
  poplar: { tile: 'leaves', count: 100, size: 1.75, tilt: 0.7 },
  pine: { tile: 'needles', count: 110, size: 2.1, tilt: 0.9 },
};
/**
 * The same for the bushes (decision 0177), whose shapes are a unit across and stretched to size.
 * Bushes are small, so their sprays are gone much sooner. The willow brush by the water (decision
 * 0186) is drawn bigger from its shape, so its sprays and leaf cover are smaller in the shape's own units,
 * and its sprays stand up from it, leaning out by up to `tilt`, rather than lying over it.
 */
const BUSH_SPRAYS = {
  leafy: { tile: 'leaves', count: 20, size: 0.8, tilt: 0.75 },
  evergreen: { tile: 'leaves', count: 34, size: 0.5, tilt: 0.6 },
  willow: { tile: 'willow', count: 52, size: 0.44, tilt: 0.9 },
} as const;
export const BUSH_FADE = { from: 70, gone: 190 };
const BUSH_COVER_SPAN = 1.5;
/** The willow brush's leaf cover, squeezed sideways so its leaves are narrow and upright. */
const WILLOW_COVER_SPAN = 0.55;
const WILLOW_COVER_SQUEEZE = 2;

/** How much smaller the plain crown under the sprays is, so they stay within the tree's measured size. */
const TUCK = 0.86;
/** How far the painted leaf cover on the plain crown runs before it repeats (m). */
const COVER_SPAN = 2.2;

/** A crown with its foliage. `density` (0 to 1) thins the sprays out for phones. */
export function leafyCrown(kind: TreeKind, shape: TreeShape, density: number): THREE.BufferGeometry {
  const parts = new Foliage();
  if (kind === 'spruce') growSpruce(parts, shape, density);
  else growSprays(parts, shape.crown, SPRAYS[kind], density, COVER_SPAN);
  const crown = swayFrom(parts.finish(), shape.crownMiddle);
  if (kind === 'spruce') snowOnMiddle(crown);
  return crown;
}

/**
 * A bush's shape under its painted leaf cover, and apart from it the sprays of leaves (small, close ones on an evergreen)
 * that lie over it, so only the bushes near the camera need them. `density` (0 to 1) thins them out for phones.
 * `willow` is the brush by the water, in narrow, arching sprays.
 */
export function leafyBush(kind: 'leafy' | 'evergreen' | 'willow', shape: THREE.BufferGeometry, density: number): { body: THREE.BufferGeometry; sprays: THREE.BufferGeometry } {
  const parts = new Foliage();
  growSprays(parts, shape, BUSH_SPRAYS[kind], density, kind === 'willow' ? WILLOW_COVER_SPAN : BUSH_COVER_SPAN);
  // (The plain shape's corners come first.)
  const all = parts.finish(), split = shape.getAttribute('position').count;
  const part = (from: number, to?: number) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(all.attributes)) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(attribute.array.slice(from * attribute.itemSize, to && to * attribute.itemSize), attribute.itemSize));
    }
    return geometry;
  };
  return { body: part(0, split), sprays: part(split) };
}

/**
 * How far out along its skirt each part of a spruce's dark middle is, for the snow. The middle is drawn slim,
 * so `markBoughs` would take all of it as by the trunk, and spruces far off would be plain white cones.
 */
function snowOnMiddle(spruce: THREE.BufferGeometry): void {
  const out = markBoughs(spruce).getAttribute('boughOut'), spray = spruce.getAttribute('spray');
  // (Each of its triangles is two corners of the skirt's rim, then its top.)
  for (let i = 0; i < out.count; i++) if (spray.getZ(i) < 0.5) out.setX(i, i % 3 === 2 ? 0.2 : 1);
}

/** Marks a crown with no sprays (bare winter branches), so the foliage's shader leaves it alone. */
export function withoutSprays(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('spray', new THREE.BufferAttribute(new Float32Array(count * 3).fill(-1), 3));
  geometry.setAttribute('sprayOut', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

/** Sprays scattered evenly over the outside of a crown's rounded masses. */
function growSprays(parts: Foliage, crown: THREE.BufferGeometry, look: { tile: Tile; count: number; size: number; tilt: number }, density: number, coverSpan: number): void {
  const rand = seededRandom(173);
  const body = roundedBody(crown);
  const triangles = body.position.length / 3;
  const willow = look.tile === 'willow';
  // The plain crown, drawn in a little: it is the shaded inside of the tree seen between the sprays.
  for (let i = 0; i < body.position.length; i++) {
    const at = body.position[i].clone().multiplyScalar(TUCK);
    const [u, v] = leafCover(body, i, coverSpan);
    parts.corner(at, body.normal[i], body.colour[i].clone().multiplyScalar(0.85), willow ? u * WILLOW_COVER_SQUEEZE : u, v, 0, at.clone().sub(body.position[i]));
  }
  const reachOf: number[] = [];
  let area = 0;
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [body.position[t * 3], body.position[t * 3 + 1], body.position[t * 3 + 2]];
    ab.subVectors(b, a).cross(ac.subVectors(c, a));
    // Willow stands up from the brush, so it grows thickest round the sides, to cover them, and not at all underneath.
    const thick = !willow ? 1 : ab.y < -0.4 * ab.length() ? 0 : ab.y > 0.6 * ab.length() ? 0.45 : 1;
    area += (ab.length() / 2) * thick;
    reachOf.push(area);
  }
  const count = Math.round(look.count * density);
  // Fewer sprays are each a little bigger, so a phone's trees are as full.
  const size = look.size * Math.min(1.35, 1 / Math.sqrt(density));
  let t = 0;
  for (let i = 0; i < count; i++) {
    const want = ((i + rand()) / count) * area;
    while (t < triangles - 1 && reachOf[t] < want) t++;
    let u = rand(), v = rand();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const mix = (from: THREE.Vector3[]) => new THREE.Vector3()
      .addScaledVector(from[t * 3], 1 - u - v).addScaledVector(from[t * 3 + 1], u).addScaledVector(from[t * 3 + 2], v);
    const normal = mix(body.normal).normalize();
    const at = mix(body.position).multiplyScalar(TUCK + 0.03);
    if (willow) {
      standSpray(parts, at, normal, body.colour[t * 3], size * (0.8 + rand() * 0.45), look.tilt, rand);
      continue;
    }
    // Facing outward, tipped a different way each time, so the crown's edge is ragged from every side.
    const facing = normal.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2 * look.tilt)).normalize();
    const side = new THREE.Vector3().crossVectors(Math.abs(facing.y) < 0.9 ? UP : EAST, facing).normalize();
    const turn = (rand() - 0.5) * (look.tile === 'needles' ? 6.28 : 1.6);
    side.applyAxisAngle(facing, turn);
    const up = new THREE.Vector3().crossVectors(facing, side);
    const half = (size * (0.8 + rand() * 0.45)) / 2;
    const lit = body.colour[t * 3].clone().multiplyScalar(0.92 + rand() * 0.26);
    parts.quad(at, side.multiplyScalar(half), up.multiplyScalar(half), normal, lit, look.tile, rand() < 0.5);
  }
}

/**
 * A spray of willow whips standing on the brush at `foot`: near upright on top of the clump, leaning out
 * more toward its sides, dark at its foot and pale at its tips. It shrinks away into the brush, not in mid-air.
 */
function standSpray(parts: Foliage, foot: THREE.Vector3, normal: THREE.Vector3, light: THREE.Color, tall: number, tilt: number, rand: () => number): void {
  const lean = tilt * (0.35 + 0.65 * rand());
  const grow = new THREE.Vector3(normal.x * lean + (rand() - 0.5) * 0.3, 1, normal.z * lean + (rand() - 0.5) * 0.3).normalize();
  // Turned any way round, so some face the camera from every side.
  const side = new THREE.Vector3().crossVectors(grow, EAST).normalize().applyAxisAngle(grow, rand() * Math.PI * 2).multiplyScalar(tall * 0.45);
  const shade = 0.92 + rand() * 0.26, flip = rand() < 0.5;
  const low = light.clone().multiplyScalar(shade * 0.8), high = light.clone().multiplyScalar(shade * 1.12);
  // It starts a little below `foot`, just outside the clump, so it covers the side it stands by.
  const start = foot.clone().addScaledVector(normal, 0.03).addScaledVector(grow, -0.35 * tall);
  for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
    const at = start.clone().addScaledVector(side, x).addScaledVector(grow, tall * y);
    parts.corner(at, normal, y ? high : low, ...tileAt('willow', (flip ? 1 - x : 1 + x) / 2, y), 1, at.clone().sub(foot));
  }
}

/** A spruce's tiers of boughs, from the ground up: each droops, dark by the trunk and pale at its tips. */
function growSpruce(parts: Foliage, shape: TreeShape, density: number): void {
  const rand = seededRandom(41);
  shape.crown.computeBoundingBox();
  const { min, max } = shape.crown.boundingBox!;
  const bottom = min.y, tall = max.y - min.y, reach = shape.radius;
  const wideAt = (t: number) => reach * Math.pow(1 - t, 0.85);
  const inner = new THREE.Color(0.4, 0.47, 0.56), outer = new THREE.Color(1, 0.99, 0.88);

  // The dark middle: three stacked skirts, slim behind the boughs, that widen to the far shape's as the boughs shrink away.
  const SIDES = 7;
  for (const [low, wide, high] of [[0.03, 0.95, 0.37], [0.32, 0.74, 0.66], [0.61, 0.5, 0.98]]) {
    const top = new THREE.Vector3(0, bottom + tall * high, 0);
    for (let k = 0; k < SIDES; k++) {
      const rim = (j: number, share: number) => {
        const a = (j / SIDES) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * reach * share, bottom + tall * low, Math.sin(a) * reach * share);
      };
      for (const j of [k + 1, k, -1]) {
        const slim = j < 0 ? top : rim(j, wide * 0.32), full = j < 0 ? top : rim(j, wide);
        const normal = j < 0 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(slim.x, reach * wide * 0.12, slim.z).normalize();
        parts.corner(slim, normal, inner.clone().multiplyScalar(j < 0 ? 1.6 : 1), j / 2, j < 0 ? 3 : 0, 0, slim.clone().sub(full));
      }
    }
  }

  const tiers = Math.round(6 + 7 * density);
  // The tiers sit closer together toward the top, where the boughs are short, so they always overlap.
  const heightOf = (tier: number) => 1 - Math.pow(1 - tier / tiers, 1.35);
  for (let tier = 0; tier < tiers; tier++) {
    const t = heightOf(tier);
    const gap = (heightOf(tier + 1) - t) * tall;
    const wide = wideAt(t);
    const y = bottom + tall * (0.075 + t * 0.9);
    const boughs = Math.max(5, Math.round(10 - 6 * t));
    const turn = tier * 2.4;
    for (let k = 0; k < boughs; k++) {
      const a = turn + ((k + (rand() - 0.5) * 0.5) / boughs) * Math.PI * 2;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const across = new THREE.Vector3(-out.z, 0, out.x);
      const length = wide * (0.84 + rand() * 0.16);
      const droop = Math.max(length * (0.36 + rand() * 0.16), gap * 1.25);
      const half = Math.max(0.35, (Math.PI * wide / boughs) * 0.98);
      const shade = 0.88 + rand() * 0.2 + t * 0.08;
      // Out from the trunk, sagging more and more toward the tip, which stays inside the tree's reach.
      const rows = [0, 0.55, 1].map((s) => ({
        s,
        middle: out.clone().multiplyScalar(length * (0.06 + 0.94 * s)).setY(y - droop * s * s),
        colour: inner.clone().lerp(outer, Math.pow(s, 0.8)).multiplyScalar(shade),
        half: half * (s === 0 ? 0.55 : s === 1 ? 0.8 : 1),
      }));
      const centre = rows[1].middle;
      const normal = out.clone().multiplyScalar(0.75).setY(0.66).normalize();
      for (let r = 0; r < rows.length - 1; r++) {
        const [near, far] = [rows[r], rows[r + 1]];
        const corner = (row: typeof near, sideways: number) => {
          // The sides of a bough hang a little below its spine.
          const at = clampReach(row.middle.clone().addScaledVector(across, sideways * row.half), reach);
          at.y = Math.max(bottom, at.y - row.half * 0.22);
          const n = normal.clone().addScaledVector(across, sideways * 0.35).normalize();
          parts.corner(at, n, row.colour, ...tileAt('bough', (sideways + 1) / 2, row.s), 1, at.clone().sub(centre));
        };
        corner(near, -1); corner(near, 1); corner(far, 1);
        corner(near, -1); corner(far, 1); corner(far, -1);
      }
    }
  }
  // The leader at the very top, as two crossed upright sprays.
  const tip = new THREE.Vector3(0, max.y - tall * 0.055, 0);
  for (const side of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]) {
    parts.quad(tip, side.multiplyScalar(reach * 0.14), new THREE.Vector3(0, tall * 0.055, 0), new THREE.Vector3(0, 1, 0), outer, 'bough', false);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const EAST = new THREE.Vector3(1, 0, 0);

/** Keeps a point within `reach` of the trunk's line. */
function clampReach(p: THREE.Vector3, reach: number): THREE.Vector3 {
  const r = Math.hypot(p.x, p.z);
  if (r > reach) { p.x *= reach / r; p.z *= reach / r; }
  return p;
}

/** A flat-sided crown with its corners' light and direction shared between the faces that meet there, so it shades round. */
function roundedBody(crown: THREE.BufferGeometry): { position: THREE.Vector3[]; normal: THREE.Vector3[]; colour: THREE.Color[] } {
  const p = crown.getAttribute('position'), c = crown.getAttribute('color');
  const position: THREE.Vector3[] = [], keys: string[] = [];
  const shared = new Map<string, { normal: THREE.Vector3; colour: THREE.Color; faces: number }>();
  for (let i = 0; i < p.count; i++) {
    position.push(new THREE.Vector3().fromBufferAttribute(p, i));
    keys.push(`${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`);
  }
  for (let i = 0; i < p.count; i += 3) {
    const face = new THREE.Vector3().subVectors(position[i + 1], position[i]).cross(new THREE.Vector3().subVectors(position[i + 2], position[i]));
    for (let j = i; j < i + 3; j++) {
      const at = shared.get(keys[j]) ?? { normal: new THREE.Vector3(), colour: new THREE.Color(0, 0, 0), faces: 0 };
      at.normal.add(face);
      at.colour.add(new THREE.Color(c.getX(j), c.getY(j), c.getZ(j)));
      at.faces++;
      shared.set(keys[j], at);
    }
  }
  return {
    position,
    normal: keys.map((k) => shared.get(k)!.normal.clone().normalize()),
    colour: keys.map((k) => { const at = shared.get(k)!; return at.colour.clone().multiplyScalar(1 / at.faces); }),
  };
}

/** Where a corner of the plain crown is on the painted leaf cover, laid flat over its face from the side it faces most. */
function leafCover(body: { position: THREE.Vector3[] }, i: number, span: number): [number, number] {
  const [a, b, c] = [0, 1, 2].map((k) => body.position[i - (i % 3) + k]);
  const face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const p = body.position[i], x = Math.abs(face.x), y = Math.abs(face.y), z = Math.abs(face.z);
  const [u, v] = y > x && y > z ? [p.x, p.z] : x > z ? [p.z, p.y] : [p.x, p.y];
  return [u / span, v / span];
}

/** Where a point of a tile (0 to 1 each way) is in the whole picture, kept off the tile's very edge. */
function tileAt(tile: Tile, u: number, v: number): [number, number] {
  return [(TILES[tile] + 0.01 + 0.98 * u) / TILE_COUNT, 0.01 + 0.98 * v];
}

/** Collects a crown's triangles. */
class Foliage {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];
  private readonly spray: number[] = [];
  private readonly out: number[] = [];

  /** One corner: its place in the picture (`on` 1 for a spray, 0 for plain crown under its leaf cover), and what it moves by as the sprays shrink. */
  corner(at: THREE.Vector3, normal: THREE.Vector3, colour: THREE.Color, u: number, v: number, on: number, out: THREE.Vector3): void {
    this.position.push(at.x, at.y, at.z);
    this.normal.push(normal.x, normal.y, normal.z);
    this.colour.push(Math.min(1, colour.r), Math.min(1, colour.g), Math.min(1, colour.b));
    this.spray.push(u, v, on);
    this.out.push(out.x, out.y, out.z);
  }

  quad(centre: THREE.Vector3, side: THREE.Vector3, up: THREE.Vector3, normal: THREE.Vector3, colour: THREE.Color, tile: Tile, flip: boolean): void {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const out = side.clone().multiplyScalar(x).addScaledVector(up, y);
      this.corner(centre.clone().add(out), normal, colour, ...tileAt(tile, (flip ? 1 - x : 1 + x) / 2, (y + 1) / 2), 1, out);
    }
  }

  finish(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3));
    geometry.setAttribute('spray', new THREE.Float32BufferAttribute(this.spray, 3));
    geometry.setAttribute('sprayOut', new THREE.Float32BufferAttribute(this.out, 3));
    return geometry;
  }
}

/**
 * The picture of the four sprays: how light each spot is (red), and how far inside a leaf it
 * is (green, 128 at the edge), which keeps the edges clean at any size. Painted here in code.
 */
export function paintSprays(): Uint8Array {
  const width = TILE_SIZE * TILE_COUNT;
  const data = new Uint8Array(width * TILE_SIZE * 2);
  const rand = seededRandom(7);
  /** One leaf or needle: from (x, y) toward `angle`, `long` by `wide` (shares of the tile), this light. Later ones lie on top. */
  const dab = (tile: Tile, x: number, y: number, angle: number, long: number, wide: number, tone: number) => {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const cx = x + (cos * long) / 2, cy = y + (sin * long) / 2;
    const r = long / 2 + 0.03;
    for (let j = Math.max(1, Math.floor((cy - r) * TILE_SIZE)); j < Math.min(TILE_SIZE - 1, (cy + r) * TILE_SIZE); j++) {
      for (let i = Math.max(1, Math.floor((cx - r) * TILE_SIZE)); i < Math.min(TILE_SIZE - 1, (cx + r) * TILE_SIZE); i++) {
        const dx = (i + 0.5) / TILE_SIZE - cx, dy = (j + 0.5) / TILE_SIZE - cy;
        const along = (dx * cos + dy * sin) / (long / 2), off = (-dx * sin + dy * cos) / (wide / 2);
        // A pointed oval; `inside` is in texels, near enough.
        const inside = (1 - along * along - Math.abs(off)) * (wide / 2) * TILE_SIZE;
        const edge = Math.max(0, Math.min(255, 128 + inside * 40));
        const at = (j * width + TILES[tile] * TILE_SIZE + i) * 2;
        if (edge > 128) data[at] = Math.max(0, Math.min(255, 255 * tone * (0.94 + 0.12 * (off > 0 ? 1 : 0))));
        else if (data[at + 1] === 0) data[at] = 255 * tone;
        data[at + 1] = Math.max(data[at + 1], edge);
      }
    }
  };
  // Leaves: a loose clump, darker behind and lighter in front, with some poking out all round.
  for (let i = 0; i < 95; i++) {
    const share = i / 95, a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * 0.33;
    const x = 0.5 + Math.cos(a) * d, y = 0.5 + Math.sin(a) * d;
    dab('leaves', x, y, a + (rand() - 0.5) * 1.5, 0.15 + rand() * 0.06, 0.08 + rand() * 0.035, 0.55 + share * 0.3 + rand() * 0.15);
  }
  // Needles: bursts of long needles from the middle, the ponderosa's pompoms.
  for (let i = 0; i < 120; i++) {
    const share = i / 120, a = rand() * Math.PI * 2, d = rand() * 0.16;
    dab('needles', 0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, a + (rand() - 0.5) * 0.5, 0.2 + rand() * 0.13, 0.026 + rand() * 0.012, 0.5 + share * 0.32 + rand() * 0.18);
  }
  // A spruce bough: a spine from the trunk (bottom) to the tip, with needled twigs raking forward off both sides.
  for (let i = 0; i < 38; i++) {
    const s = i / 38;
    for (const side of [-1, 1]) {
      const long = (0.47 - 0.3 * Math.pow(s, 1.6)) * (0.8 + rand() * 0.25);
      const angle = Math.PI / 2 - side * (0.95 - 0.35 * s + (rand() - 0.5) * 0.16);
      dab('bough', 0.5, 0.02 + s * 0.78, angle, long, 0.042 + rand() * 0.014, 0.5 + 0.22 * s + rand() * 0.28);
    }
  }
  dab('bough', 0.5, 0.6, Math.PI / 2, 0.38, 0.06, 0.95);
  // Willow: whips fanning up from the foot (bottom) and arching over, with narrow leaves in pairs along them.
  // The outer whips are behind, the middle ones in front.
  for (const spread of [-1, 1, -0.55, 0.55, 0]) {
    let x = 0.5 + spread * 0.05, y = 0.03;
    const long = 0.78 - Math.abs(spread) * 0.06, steps = 8;
    for (let i = 0; i < steps; i++) {
      const s = i / steps, angle = Math.PI / 2 - spread * (0.16 + 0.75 * s);
      dab('willow', x, y, angle, (long / steps) * 1.7, 0.024, 0.38);
      if (i > 0) {
        for (const side of [-1, 1]) {
          const tone = 0.42 + 0.34 * s + rand() * 0.24;
          dab('willow', x, y, angle + side * (0.3 + rand() * 0.25), 0.21 - 0.05 * s + rand() * 0.04, 0.034 + rand() * 0.01, tone);
        }
      }
      x += (Math.cos(angle) * long) / steps;
      y += (Math.sin(angle) * long) / steps;
    }
    dab('willow', x, y, Math.PI / 2 - spread * 0.91, 0.14, 0.034, 0.95);
  }
  return data;
}

/** How light each spot of the leaf cover is: leaves overlapping all over, with deep shade between, repeating without a seam. */
export function paintCover(): Uint8Array {
  const data = new Uint8Array(TILE_SIZE * TILE_SIZE).fill(70);
  const rand = seededRandom(19);
  const leaves = 150;
  for (let i = 0; i < leaves; i++) {
    const cx = rand() * TILE_SIZE, cy = rand() * TILE_SIZE, angle = rand() * Math.PI * 2;
    const long = (0.085 + rand() * 0.03) * TILE_SIZE, wide = long * 0.52, tone = 0.35 + 0.4 * (i / leaves) + rand() * 0.2;
    const cos = Math.cos(angle), sin = Math.sin(angle), r = Math.ceil(long);
    for (let j = -r; j <= r; j++) {
      for (let k = -r; k <= r; k++) {
        const along = (k * cos + j * sin) / long, off = (-k * sin + j * cos) / wide;
        if (1 - along * along - Math.abs(off) < 0) continue;
        const x = (Math.floor(cx) + k + TILE_SIZE) % TILE_SIZE, y = (Math.floor(cy) + j + TILE_SIZE) % TILE_SIZE;
        data[y * TILE_SIZE + x] = Math.min(255, 255 * tone * (off > 0 ? 1.06 : 0.94));
      }
    }
  }
  return data;
}

const pictures: { sprays?: THREE.DataTexture; cover?: THREE.DataTexture } = {};
function sprayPicture(): THREE.DataTexture {
  return (pictures.sprays ??= smoothPicture(new THREE.DataTexture(paintSprays(), TILE_SIZE * TILE_COUNT, TILE_SIZE, THREE.RGFormat, THREE.UnsignedByteType)));
}
function coverPicture(): THREE.DataTexture {
  if (!pictures.cover) {
    pictures.cover = smoothPicture(new THREE.DataTexture(paintCover(), TILE_SIZE, TILE_SIZE, THREE.RedFormat, THREE.UnsignedByteType));
    pictures.cover.wrapS = pictures.cover.wrapT = THREE.RepeatWrapping;
  }
  return pictures.cover;
}
function smoothPicture(picture: THREE.DataTexture): THREE.DataTexture {
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

/** Draws the sprays of crowns from `leafyCrown`, shrinking them away with distance (and leaves crowns marked by `withoutSprays` as they are). */
export function paintedSprays(material: THREE.MeshLambertMaterial, on: 'tree' | 'bush' = 'tree'): void {
  const fade = on === 'bush' ? BUSH_FADE : FADE;
  material.side = THREE.DoubleSide;
  patchShader(material, `leaf-sprays-${on}`, (shader) => {
    shader.uniforms.uSprays = { value: sprayPicture() };
    shader.uniforms.uLeafCover = { value: coverPicture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 spray;\nattribute vec3 sprayOut;\nvarying vec3 vSpray;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSpray = spray;
#ifdef USE_INSTANCING
{
  float away = distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, cameraPosition);
  transformed -= sprayOut * smoothstep(${fade.from.toFixed(1)}, ${fade.gone.toFixed(1)}, away);
}
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uSprays;\nuniform sampler2D uLeafCover;\nvarying vec3 vSpray;')
      .replace('#include <color_fragment>', `#include <color_fragment>
// (Read outside the "if", so its size on screen is known everywhere.)
vec2 sprayHere = texture2D(uSprays, vSpray.xy).rg;
float coverHere = texture2D(uLeafCover, vSpray.xy).r;
vec3 sprayFace = cross(dFdx(vViewPosition), dFdy(vViewPosition));
if (vSpray.z > 0.5) {
  // Seen nearly edge on, a flat spray would show as a streak: leave it out.
  float faceOn = abs(dot(normalize(vViewPosition), normalize(sprayFace + vec3(1e-9))));
  if (sprayHere.g < 0.5 || faceOn < 0.16) discard;
  diffuseColor.rgb *= 0.35 + 0.85 * sprayHere.r;
} else if (vSpray.z > -0.5) {
  diffuseColor.rgb *= 0.35 + 0.85 * coverHere;
}`)
      // A spray is lit as the part of the crown it lies on, whichever side of it is seen.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vSpray.z > 0.5) normal = normalize(vNormal);');
  });
}
