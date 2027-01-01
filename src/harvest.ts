import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import { Puffs } from './drive/puffs';
import { Part } from './drive/streetKit';
import { groundPatch } from './groundPatch';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { fieldRectangle } from './sportsFields';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { inTileOrder } from './townTiles';
import { box } from './vehicleKit';
import { cropFields, FALLOW, fallowFrom, ringArea } from './wheatFields';

/**
 * Harvest time on the Palouse (decision 0297). In summer a combine works its way up and down a few of
 * the town's wheat fields, leaving pale stubble and rows of straw behind it in a cloud of dust. In
 * fall the straw stands about the fields in big round bales.
 */

/** How wide the combine cuts (m), how close to a field's edge (m), and how fast it goes (m/s). */
export const CUT = 9, EDGE = 14, PACE = 3;
/** A row shorter than this isn't worth cutting (m). */
const SHORTEST_ROW = 45;
/** How many fields are being cut, how big they are (m²), and how far apart. */
const COMBINES = 4, FIELD = { least: 50_000, most: 420_000 }, APART = 600;
/** Fields that are sown in every season, by a clear margin. */
const ALWAYS_SOWN = Math.max(...Object.values(FALLOW)) + 0.04;

/** One run of the combine across the field, from (ax, az) to (bx, bz), starting `from` metres along its whole way. */
export interface Row { ax: number; az: number; bx: number; bz: number; from: number }
/** Its whole way: the rows, and the line it drives (x, z and how far along, in turn), round the ends. */
export interface Round { rows: Row[]; line: number[]; long: number }

/** The fields being cut: middling ones that are always sown, well apart, the nearest to town first. */
export function harvestFields(map: Pick<MapData, 'areas'>): FlatPoints[] {
  const good = cropFields(map).filter(({ area, seed }) => { const size = ringArea(area.p); return fallowFrom(seed) > ALWAYS_SOWN && size > FIELD.least && size < FIELD.most; })
    .map(({ area }) => ({ p: area.p, ...fieldRectangle(area.p) })).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const chosen: typeof good = [];
  for (const f of good) if (chosen.length < COMBINES && chosen.every((o) => Math.hypot(o.x - f.x, o.z - f.z) > APART)) chosen.push(f);
  return chosen.map(({ p }) => p);
}

/** Up and down a field lengthways, `CUT` metres at a time, keeping to where it's `clear` (of trees, streets and buildings). */
export function combineRound(ring: FlatPoints, clear: (x: number, z: number) => boolean = () => true): Round {
  const { x, z, dx, dz, length, width } = fieldRectangle(ring), rows: Row[] = [], line: number[] = [];
  let long = 0, last: [number, number] | null = null;
  const go = (px: number, pz: number) => { if (last) long += Math.hypot(px - last[0], pz - last[1]); last = [px, pz]; line.push(px, pz, long); };
  for (let v = -width / 2 + EDGE; v <= width / 2 - EDGE; v += CUT) {
    const at = (u: number): [number, number] => [x + dx * u - dz * v, z + dz * u + dx * v];
    const ok = (u: number) => { const [px, pz] = at(u); return inside(ring, px, pz) && clear(px, pz) && clear(px - dz * CUT / 2, pz + dx * CUT / 2) && clear(px + dz * CUT / 2, pz - dx * CUT / 2); };
    // The longest stretch of the row with nothing in the way.
    let best: [number, number] = [0, 0], start: number | null = null;
    for (let u = -length / 2; u <= length / 2 + 6; u += 6) {
      if (u <= length / 2 && ok(u)) start ??= u;
      else if (start !== null) { if (u - 6 - start > best[1] - best[0]) best = [start, u - 6]; start = null; }
    }
    const [u0, u1] = [best[0] + EDGE, best[1] - EDGE];
    if (u1 - u0 < SHORTEST_ROW) continue;
    const there = rows.length % 2 === 0, [ax, az] = at(there ? u0 : u1), [bx, bz] = at(there ? u1 : u0), on = there ? 1 : -1;
    // Swinging round wide at the end of the last row, onto this one.
    if (last) go(ax - dx * on * 7, az - dz * on * 7);
    go(ax, az);
    rows.push({ ax, az, bx, bz, from: long });
    go(bx, bz);
    go(bx + dx * on * 7, bz + dz * on * 7);
  }
  return { rows, line, long };
}

function inside(ring: FlatPoints, x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd;
  }
  return odd;
}

/** Where the combine is `along` metres into its round, and which way it's going. */
export function onRound({ line }: Round, along: number): { x: number; z: number; heading: number } {
  let i = 0;
  while (i + 6 < line.length && line[i + 5] < along) i += 3;
  const t = THREE.MathUtils.clamp((along - line[i + 2]) / (line[i + 5] - line[i + 2] || 1), 0, 1), dx = line[i + 3] - line[i], dz = line[i + 4] - line[i + 1];
  return { x: line[i] + dx * t, z: line[i + 1] + dz * t, heading: Math.atan2(dx, dz) };
}

/**
 * The stubble of every row of a round, laid over the field. Each corner knows how far along the
 * round the combine cuts it, so the shader can show just what's been cut so far.
 */
export function stubbleGeometry(round: Round, terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], cut: number[] = [], index: number[] = [];
  for (const { ax, az, bx, bz, from } of round.rows) {
    const long = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / long, fz = (bz - az) / long, sx = -fz * (CUT / 2 + 0.02), sz = fx * (CUT / 2 + 0.02);
    const patch = groundPatch(terrain, [ax + sx, az + sz, bx + sx, bz + sz, bx - sx, bz - sz, ax - sx, az - sz, ax + sx, az + sz]), start = positions.length / 3;
    patch.xs.forEach((x, i) => {
      const z = patch.zs[i];
      positions.push(x, patch.ys[i] + 0.05, z);
      cut.push(from + (x - ax) * fx + (z - az) * fz, ((x - ax) * -fz + (z - az) * fx) / (CUT / 2));
    });
    for (const t of patch.triangles) index.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function stubbleMaterial(done: { value: number }): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ color: '#e8d092', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCutTo = done;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cut;\nvarying vec2 vCut;').replace('#include <project_vertex>', '#include <project_vertex>\nvCut = cut;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCutTo;\nvarying vec2 vCut;').replace('#include <color_fragment>', `#include <color_fragment>
  if (vCut.x > uCutTo) discard;
  {
    // Rows of stubble, each row of the field a touch lighter or darker, and the straw left down the middle.
    float across = vCut.y * ${(CUT / 2).toFixed(1)}, aa = fwidth(across);
    float rows = (abs(fract(across * 2.5) - 0.5) - 0.25) * (1.0 - smoothstep(0.1, 0.3, aa));
    float wobble = sin(vCut.x * 0.9) * 0.12 + sin(vCut.x * 2.3) * 0.07;
    float straw = 1.0 - smoothstep(0.55, 0.95, abs(across + wobble));
    diffuseColor.rgb *= 1.0 + rows * 0.3;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.68, 0.25), straw * 0.75);
    diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(0.9, 1.0, abs(vCut.y));
  }`);
  };
  material.customProgramCacheKey = () => 'stubble';
  return material;
}

const RED = '#b93a2b', DARK = '#33353a', GLASS = '#7fb0bf', STEEL = '#a7adb0', YELLOW = '#e9b93c';
const wheel = (r: number, w: number, x: number, z: number) => new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(x, r, z);

/** A combine harvester, driving along +z: cab, grain tank heaped with wheat, unloading spout, and the wide header in front. */
export function combineShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(2.7, 1.9, 5, 0, 1.3, -0.9), RED);
  part.add(box(2.74, 0.28, 5.02, 0, 1.75, -0.9), '#e9e2d0');
  part.add(box(2.5, 0.7, 2.6, 0, 3.2, -0.9), '#9c2f23');
  part.add(new THREE.ConeGeometry(1.5, 0.6, 4).rotateY(Math.PI / 4).scale(1, 1, 1.05).translate(0, 4.15, -0.9), YELLOW);
  part.add(box(2.1, 1.5, 1.4, 0, 2.5, 1.9), GLASS);
  part.add(box(2.3, 0.18, 1.7, 0, 4, 1.9), RED);
  for (const x of [-1.05, 1.05]) for (const z of [1.22, 2.58]) part.add(box(0.12, 1.5, 0.12, x, 2.5, z), DARK);
  // The engine deck and straw chopper behind, and the spout folded back along the side.
  part.add(box(2.3, 0.9, 1, 0, 1.9, -3.8), '#8d2a20');
  part.add(box(2.2, 0.7, 0.9, 0, 0.95, -3.7), DARK);
  part.add(new THREE.CylinderGeometry(0.2, 0.2, 5, 7).rotateX(Math.PI / 2 - 0.08).translate(1.5, 3.7, -1.7), RED);
  part.add(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).translate(-0.8, 4.2, -2.9), DARK);
  // Big wheels in front, small ones behind.
  for (const x of [-1.65, 1.65]) { part.add(wheel(0.95, 0.75, x, 1.2), DARK); part.add(wheel(0.6, 0.45, x * 0.85, -2.9), DARK); part.add(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 10).rotateZ(Math.PI / 2).translate(x, 0.95, 1.2), YELLOW); }
  // The feeder house down to the header, and the header: a long trough with a divider at each end.
  part.add(box(1.3, 0.8, 2.2, 0, 0, 0).rotateX(0.42).translate(0, 1.05, 2.9), RED);
  part.add(box(CUT, 0.9, 0.16, 0, 0.3, 3.75), RED);
  part.add(box(CUT, 0.14, 1.3, 0, 0.22, 4.35), STEEL);
  part.add(new THREE.CylinderGeometry(0.26, 0.26, CUT - 0.3, 8).rotateZ(Math.PI / 2).translate(0, 0.62, 4.1), STEEL);
  for (const x of [-CUT / 2, CUT / 2]) part.add(new THREE.ConeGeometry(0.4, 1.9, 4).rotateX(Math.PI / 2).translate(x, 0.5, 4.9), YELLOW);
  for (const x of [-CUT / 2 + 0.1, CUT / 2 - 0.1]) part.add(box(0.1, 0.12, 1.3, x, 1.05, 4.3), DARK);
  return part.finish(4.4);
}

/** The reel that turns over the header, sweeping the wheat in. Its axle is at the origin, along x. */
export function reelShape(): THREE.BufferGeometry {
  const part = new Part(), wide = CUT - 0.5;
  part.add(new THREE.CylinderGeometry(0.07, 0.07, wide, 6).rotateZ(Math.PI / 2), DARK);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, y = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
    part.add(box(wide, 0.08, 0.1, 0, 0, 0).rotateX(a).translate(0, y, z), YELLOW);
    for (let k = -2; k <= 2; k++) part.add(box(0.06, 0.74, 0.06, 0, 0, 0).rotateX(a).translate(k * (wide / 4.2), 0, 0), YELLOW);
  }
  return part.finish(1);
}

/** A big round straw bale lying on its side, its end a spiral of straw. About 1.9 m across. */
export function baleShape(): THREE.BufferGeometry {
  const part = new Part(), r = 0.95;
  part.add(new THREE.CylinderGeometry(r, r, 1.4, 14, 1, true).rotateZ(Math.PI / 2).translate(0, r - 0.05, 0), '#dcb45a');
  for (const x of [-0.38, 0.05, 0.45]) part.add(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.05, 14, 1, true).rotateZ(Math.PI / 2).translate(x, r - 0.05, 0), '#b98d3c');
  for (const way of [-1, 1]) for (const [k, size, colour] of [[0, r, '#e9c877'], [1, r * 0.68, '#d2a64c'], [2, r * 0.4, '#e9c877'], [3, r * 0.16, '#c2953f']] as [number, number, string][]) {
    part.add(new THREE.CircleGeometry(size, 14).rotateY(way * Math.PI / 2).translate(way * (0.7 + k * 0.006), r - 0.05, 0), colour);
  }
  return part.finish(1.9);
}

export interface Bale { x: number; z: number; heading: number }

/** Where the bales are dropped: along every fourth or fifth row, a good way apart. */
export function balesOf(rounds: readonly Round[]): Bale[] {
  return rounds.flatMap(({ rows }, n) => {
    const rand = seededRandom(hashString(`bales:${n}`)), bales: Bale[] = [];
    for (let i = 1 + Math.floor(rand() * 2); i < rows.length; i += 4 + Math.floor(rand() * 2)) {
      const { ax, az, bx, bz } = rows[i], long = Math.hypot(bx - ax, bz - az);
      for (let d = 10 + rand() * 30; d < long - 5; d += 32 + rand() * 22) bales.push({ x: ax + (bx - ax) * d / long, z: az + (bz - az) * d / long, heading: Math.atan2(bx - ax, bz - az) + (rand() - 0.5) * 0.7 });
    }
    return bales;
  });
}

interface Machine { round: Round; group: THREE.Group; reel: THREE.Mesh; done: { value: number }; heading: number; dust: number }

/** The harvest: stubble, combines and bales, for the scene. `bales` is for `TownTiles` to draw a block at a time. */
export class Harvest {
  readonly group = new THREE.Group();
  readonly bales: { mesh: THREE.InstancedMesh; spots: Bale[] };
  private out = true;
  private hidden = false;
  private readonly machines: Machine[] = [];
  private readonly dust = new Puffs();
  private readonly baled = baleShape();

  constructor(fields: readonly FlatPoints[], private readonly terrain: Terrain, clear: (x: number, z: number) => boolean, shadows: boolean) {
    this.group.name = 'harvest';
    const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(painted);
    const combine = combineShape(), reel = reelShape(), rounds = fields.map((p) => combineRound(p, clear)).filter((r) => r.rows.length > 3);
    rounds.forEach((round, i) => {
      // Somewhere in the middle of the job when you arrive.
      const done = { value: round.long * (0.3 + 0.35 * seededRandom(hashString(`combine:${i}`))()) };
      const stubble = new THREE.Mesh(stubbleGeometry(round, terrain), stubbleMaterial(done));
      stubble.name = 'stubble';
      stubble.receiveShadow = shadows;
      const group = new THREE.Group(), body = new THREE.Mesh(combine, painted), turning = new THREE.Mesh(reel, painted);
      turning.position.set(0, 1.15, 4.6);
      for (const m of [body, turning]) { m.castShadow = m.receiveShadow = shadows; group.add(m); }
      group.name = 'combine';
      this.group.add(stubble, group);
      this.machines.push({ round, group, reel: turning, done, heading: onRound(round, done.value).heading, dust: 0 });
    });
    this.group.add(this.dust.mesh);
    this.group.traverse((o) => { o.raycast = () => {}; }); // never picked by taps or clicks
    const spots = inTileOrder(balesOf(rounds)), mesh = new THREE.InstancedMesh(this.baled, painted, spots.length), m = new THREE.Matrix4();
    spots.forEach((b, i) => mesh.setMatrixAt(i, m.makeRotationY(b.heading).setPosition(b.x, terrain.heightAt(b.x, b.z), b.z)));
    mesh.name = 'bales';
    mesh.castShadow = mesh.receiveShadow = shadows;
    this.bales = { mesh, spots };
  }

  /** Combines in summer, bales in fall, neither under snow. */
  setSeason(season: Season, snow: boolean): void {
    this.out = season === 'summer' && !snow;
    this.group.visible = this.out && !this.hidden;
    this.bales.mesh.geometry = season === 'fall' && !snow ? this.baled : NOTHING;
    if (!this.group.visible) this.dust.clear();
  }

  /** Puts the combines away whatever the season (in the invasion game, which has one of its own). */
  set away(away: boolean) {
    this.hidden = away;
    this.group.visible = this.out && !away;
  }

  /** Where the combines are, to bump into: none unless they're out. */
  get spots(): { x: number; z: number; heading: number }[] {
    return this.group.visible ? this.machines.map(({ group, heading }) => ({ x: group.position.x, z: group.position.z, heading })) : [];
  }

  /** Every frame: the combines drive on, cutting as they go. */
  update(dt: number, camera: THREE.Vector3): void {
    if (!this.group.visible) return;
    for (const m of this.machines) {
      // Its header is a little ahead of its middle. When the field's all cut, it starts again.
      m.done.value = (m.done.value + PACE * dt) % m.round.long;
      const at = onRound(m.round, Math.max(0, m.done.value - 4.5)), h = (x: number, z: number) => this.terrain.heightAt(x, z);
      const turn = Math.atan2(Math.sin(at.heading - m.heading), Math.cos(at.heading - m.heading));
      m.heading += THREE.MathUtils.clamp(turn, -0.7 * dt, 0.7 * dt);
      const s = Math.sin(m.heading), c = Math.cos(m.heading);
      const ahead = new THREE.Vector3(s * 5, h(at.x + s * 2.5, at.z + c * 2.5) - h(at.x - s * 2.5, at.z - c * 2.5), c * 5).normalize();
      const side = new THREE.Vector3(c * 4, h(at.x + c * 2, at.z - s * 2) - h(at.x - c * 2, at.z + s * 2), -s * 4).normalize();
      const up = new THREE.Vector3().crossVectors(ahead, side).normalize();
      m.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.crossVectors(up, ahead), up, ahead));
      m.group.position.set(at.x, h(at.x, at.z), at.z);
      m.reel.rotation.x += dt * 2.4;
      // Chaff and dust behind, where it can be seen.
      m.dust += dt;
      if (m.dust < 0.22 || camera.distanceTo(m.group.position) > 1200) continue;
      m.dust = 0;
      const aside = (Math.random() - 0.5) * 3;
      this.dust.add({ x: at.x - s * 5 + c * aside, y: m.group.position.y + 1.2, z: at.z - c * 5 - s * aside, vx: 1.2 - s, vy: 0.5, vz: 0.5 - c, size: 2.4 + Math.random() * 1.8, life: 4 + Math.random() * 2.5, colour: Math.random() < 0.5 ? '#e6cf98' : '#d9bd82' });
    }
    this.dust.update(dt);
  }
}

const NOTHING = new THREE.BufferGeometry();
for (const name of ['position', 'normal', 'color']) NOTHING.setAttribute(name, new THREE.Float32BufferAttribute(9, 3));
