import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baleShape, HIGH, strawPicture } from './bales';
import type { Ground } from './effects';
import { type Block, type BlockKind, STEPS, type Wheel, WHEEL } from './fight';
import { clamp } from './poses';

/**
 * What stands about where you fight, drawn: stacks of hay, apple crates, a hay wagon and giant
 * cheese wheels. Their shapes match the ones the rules use (blocks.ts and wheel.ts).
 */

/** Four bales, and two more on one end. */
const HAY_PILE: readonly [along: number, across: number, up: number][] = [[-0.75, -0.37, 0], [-0.75, 0.37, 0], [0.75, -0.37, 0], [0.75, 0.37, 0], [0.75, -0.37, 1], [0.75, 0.37, 1]];
/** Three crates: two side by side, one on top. */
const CRATE_PILE: readonly [along: number, up: number, turn: number][] = [[-0.56, 0, 0.04], [0.57, 0, -0.05], [-0.54, 1, 0.12]];

export class Props {
  readonly group = new THREE.Group();
  private readonly hay: THREE.InstancedMesh | null;
  private readonly hayPlaces: { at: THREE.Matrix4; block: Block }[] = [];
  private readonly wheels: THREE.Mesh[] = [];
  private readonly shades: THREE.Mesh[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();
  private readonly lean = new THREE.Quaternion();
  private readonly spin = new THREE.Quaternion();
  private hayMoved = true;
  private readonly awnings: { mesh: THREE.Mesh; x: number; z: number; y: number; since: number }[] = [];

  constructor(blocks: readonly Block[], wheels: readonly Wheel[], private readonly ground: Ground, shadePaint: THREE.Material, random: () => number) {
    this.group.name = 'fight-props';
    // Each pile's first step is its whole footprint.
    const piles = blocks.filter((b, i) => blocks.findIndex((o) => o.pile === b.pile) === i), of = (kind: BlockKind) => piles.filter((b) => b.kind === kind);
    for (const block of of('hay')) for (const [l, w, up] of HAY_PILE) {
      this.hayPlaces.push({ block, at: this.lying(block, l, w, HIGH / 2 - 0.01 + up * 0.7, Math.PI / 2 + (random() - 0.5) * 0.07) });
    }
    this.hay = this.hayPlaces.length ? new THREE.InstancedMesh(baleShape(random, 3), new THREE.MeshLambertMaterial({ map: strawPicture(random), vertexColors: true, side: THREE.DoubleSide }), this.hayPlaces.length) : null;
    if (this.hay) this.group.add(this.hay);
    const crates = of('crates');
    if (crates.length) {
      const mesh = new THREE.InstancedMesh(crateShape(), new THREE.MeshLambertMaterial({ map: cratePicture(random), vertexColors: true }), crates.length * CRATE_PILE.length);
      crates.forEach((block, i) => CRATE_PILE.forEach(([l, up, turn], k) => mesh.setMatrixAt(i * CRATE_PILE.length + k, this.lying(block, l, 0, CRATE / 2 * 0.6 + up * 0.645, turn))));
      this.group.add(mesh);
    }
    const wagons = of('wagon');
    if (wagons.length) {
      const mesh = new THREE.InstancedMesh(wagonShape(random), new THREE.MeshLambertMaterial({ vertexColors: true }), wagons.length);
      wagons.forEach((block, i) => mesh.setMatrixAt(i, this.lying(block, 0, 0, 0, 0)));
      this.group.add(mesh);
    }
    for (const block of of('stall')) {
      const paint = new THREE.MeshLambertMaterial({ vertexColors: true }), stand = new THREE.Mesh(stallShape(), paint), awning = new THREE.Mesh(awningShape(), paint), place = this.lying(block, 0, 0, 0, 0);
      stand.applyMatrix4(place); awning.applyMatrix4(place.clone().multiply(new THREE.Matrix4().makeTranslation(0, block.top, 0)));
      this.awnings.push({ mesh: awning, x: block.x, z: block.z, y: awning.position.y, since: 9 });
      this.group.add(stand, awning);
    }
    if (wheels.length) {
      const shape = cheeseShape(), paint = [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ map: cheesePicture(random) })], flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      for (let i = 0; i < wheels.length; i++) { const wheel = new THREE.Mesh(shape, paint), shade = new THREE.Mesh(flat, shadePaint); this.wheels.push(wheel); this.shades.push(shade); this.group.add(wheel, shade); }
    }
    this.group.traverse((o) => { o.raycast = () => {}; if (o instanceof THREE.Mesh && !this.shades.includes(o)) o.castShadow = o.receiveShadow = true; if (o instanceof THREE.InstancedMesh) o.frustumCulled = false; });
    this.update(blocks, wheels);
  }

  /** So far along and across a block and this high up it, lying with the slope. */
  private lying(b: Block, along: number, across: number, up: number, turn: number): THREE.Matrix4 {
    const foot = this.ground(b.x, b.z), d = b.long * 0.8, e = b.wide * 0.8, g = this.ground;
    const u = new THREE.Vector3(b.alongX * d * 2, g(b.x + b.alongX * d, b.z + b.alongZ * d) - g(b.x - b.alongX * d, b.z - b.alongZ * d), b.alongZ * d * 2).normalize();
    const v = new THREE.Vector3(b.alongZ * e * 2, g(b.x + b.alongZ * e, b.z - b.alongX * e) - g(b.x - b.alongZ * e, b.z + b.alongX * e), -b.alongX * e * 2).normalize();
    const n = new THREE.Vector3().crossVectors(u, v);
    if (n.y < 0) n.negate();
    v.crossVectors(u, n).negate().normalize();
    const side = new THREE.Vector3().crossVectors(n, u);
    return new THREE.Matrix4().makeBasis(side, n, u).setPosition(b.x, foot, b.z).multiply(new THREE.Matrix4().makeTranslation(across, up, along)).multiply(new THREE.Matrix4().makeRotationY(turn));
  }

  /** Someone's come down on an awning: it dips and quivers. */
  boing(x: number, z: number): void { for (const a of this.awnings) if (Math.hypot(a.x - x, a.z - z) < 1.7) a.since = 0; }
  quiver(dt: number): void { for (const a of this.awnings) if (a.since < 2) { a.since += dt; a.mesh.position.y = a.y - 0.26 * Math.exp(-a.since * 4.5) * Math.cos(a.since * 26); } }

  update(blocks: readonly Block[], wheels: readonly Wheel[]): void {
    const gone = blocks.some((b) => b.kind === 'hay' && b.gone > 0);
    if (this.hay && (gone || this.hayMoved)) {
      this.hayMoved = gone;
      this.hayPlaces.forEach(({ at, block }, i) => {
        // (Fresh rules bring fresh blocks, in the same order.)
        const left = blocks.find((b) => b.pile === block.pile)?.gone ?? 0, u = left > 0 ? clamp(1 - left / 0.35) : 1, size = u <= 0 ? 0.001 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
        this.hay!.setMatrixAt(i, this.m.copy(at).scale(this.size.setScalar(Math.max(0.001, size))));
      });
      this.hay.instanceMatrix.needsUpdate = true;
    }
    wheels.forEach((w, i) => {
      const mesh = this.wheels[i], shade = this.shades[i];
      if (!mesh) return;
      mesh.visible = shade.visible = w.state !== 'gone';
      if (!mesh.visible) return;
      const y = this.ground(w.x, w.z), back = w.state === 'waiting' ? clamp(w.t / 0.3 + 1) : 1;
      mesh.position.set(w.x, y + WHEEL.r - 0.02, w.z);
      mesh.quaternion.copy(this.lean.setFromAxisAngle(UP, w.heading)).multiply(this.spin.setFromAxisAngle(ACROSS, w.rolled / WHEEL.r));
      mesh.scale.setScalar(back);
      shade.position.set(w.x, y + 0.05, w.z);
      shade.scale.set(1.5, 1, 1.5);
    });
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh && !this.shades.includes(o)) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) { m.map?.dispose(); m.dispose(); } } });
  }
}
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0);

/** Paints a shape one colour, lighter and warmer on top and cooler underneath, the way the town's painted. */
export function painted(shape: THREE.BufferGeometry, colour: string, low = -Infinity, high = Infinity): THREE.BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape, p = g.getAttribute('position'), n = g.getAttribute('normal'), out = new Float32Array(p.count * 3), c = new THREE.Color(), base = new THREE.Color(colour), warm = new THREE.Color('#fff0c4'), cool = new THREE.Color('#3b3358');
  g.computeBoundingBox();
  const y0 = Math.max(low, g.boundingBox!.min.y), y1 = Math.min(high, g.boundingBox!.max.y);
  for (let i = 0; i < p.count; i++) {
    const up = (p.getY(i) - y0) / Math.max(0.01, y1 - y0);
    c.copy(base).lerp(cool, 0.28 * (1 - clamp(up)) + (n.getY(i) < -0.5 ? 0.2 : 0)).lerp(warm, n.getY(i) > 0.5 ? 0.16 : 0.08 * clamp(up)).toArray(out, i * 3);
  }
  return g.setAttribute('color', new THREE.BufferAttribute(out, 3));
}

const CRATE = 1.08, CRATE_HIGH = 0.645;
/** A slatted crate with chunky corner posts and a rim, boarded over so you can stand on it. */
function crateShape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], box = (w: number, h: number, d: number, x: number, y: number, z: number, plain: boolean) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, 0.022).translate(x, y, z), uv = g.getAttribute('uv');
    // (The plain corner of the picture for posts and rims.)
    if (plain) for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02 + uv.getX(i) * 0.1, 0.9 + uv.getY(i) * 0.08);
    parts.push(painted(g, plain ? '#d9a05f' : '#ffffff'));
  };
  const h = CRATE_HIGH;
  box(CRATE - 0.09, h - 0.04, CRATE - 0.09, 0, 0, 0, false);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(0.13, h, 0.13, x * (CRATE / 2 - 0.065), 0, z * (CRATE / 2 - 0.065), true);
  for (const y of [-1, 1]) for (const s of [-1, 1]) { box(CRATE - 0.26, 0.09, 0.07, 0, y * (h / 2 - 0.05), s * (CRATE / 2 - 0.03), true); box(0.07, 0.09, CRATE - 0.26, s * (CRATE / 2 - 0.03), y * (h / 2 - 0.05), 0, true); }
  return mergeGeometries(parts).translate(0, h / 2 - (CRATE / 2) * 0.6, 0);
}

/** Boards, with a stencil: rows of planks, a dark gap between each. */
function cratePicture(random: () => number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 320;
  const pen = canvas.getContext('2d')!, woods = ['#c98d4c', '#d79b58', '#bd8043', '#dba566'];
  pen.fillStyle = '#4a2a18'; pen.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 4; i++) {
    const y = 6 + i * 79;
    pen.fillStyle = woods[i]; pen.beginPath(); pen.roundRect(-8, y, 528, 70, 8); pen.fill();
    pen.globalAlpha = 0.35; pen.fillStyle = '#ffe2ac'; pen.fillRect(0, y + 2, 512, 6); pen.globalAlpha = 1;
    for (let k = 0; k < 22; k++) { const x = random() * 512, yy = y + 12 + random() * 50, long = 40 + random() * 130; pen.globalAlpha = 0.3; pen.strokeStyle = random() < 0.5 ? '#8a5528' : '#f0c78c'; pen.lineWidth = 1.5 + random() * 2.5; pen.beginPath(); pen.moveTo(x, yy); pen.quadraticCurveTo(x + long / 2, yy + (random() - 0.5) * 8, x + long, yy + (random() - 0.5) * 6); pen.stroke(); }
    pen.globalAlpha = 1;
  }
  pen.globalAlpha = 0.82; pen.fillStyle = '#a32b22'; pen.textAlign = 'center'; pen.font = '800 74px Sansita, sans-serif';
  pen.fillText('APPLES', 256, 148);
  pen.font = '800 38px Sansita, sans-serif'; pen.fillText('PALOUSE', 256, 224);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** A flat hay wagon: a boarded deck on a red frame, four chunky spoked wheels and a drawbar. Its long side is along z. */
export function wagonShape(random: () => number, wheels = true): THREE.BufferGeometry {
  const [{ long, wide, top }] = STEPS.wagon, parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, colour: string, low?: number, high?: number) => { const p = painted(g, colour, low, high); p.deleteAttribute('uv'); parts.push(p); };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.03, h * 0.3)).translate(x, y, z), colour);
  const boards = ['#c98d4c', '#b97c40', '#d59c5b', '#c0854a'], n = 9, each = (long * 2) / n;
  for (let i = 0; i < n; i++) box(wide * 2 + (random() - 0.5) * 0.07, 0.09, each - 0.025, (random() - 0.5) * 0.02, top - 0.045, -long + (i + 0.5) * each, boards[i % 4]);
  for (const x of [-0.62, 0.62]) box(0.14, 0.17, long * 2 - 0.1, x, top - 0.175, 0, '#b3392b');
  for (const z of [-1.2, 1.2]) box(1.72, 0.14, 0.16, 0, 0.46, z, '#6e3a22');
  for (const z of [-1.2, 1.2]) for (const x of [-0.5, 0.5]) box(0.14, 0.32, 0.14, x, 0.64, z, '#8a4a2a');
  if (wheels) for (const z of [-1.2, 1.2]) for (const x of [-0.88, 0.88]) parts.push(wagonWheel().translate(x, 0.455, z));
  box(0.1, 0.1, 0.55, 0, 0.42, long + 0.2, '#6e3a22');
  // Wisps of hay left on the boards.
  for (let i = 0; i < 46; i++) add(new THREE.BoxGeometry(0.02, 0.014, 0.16 + random() * 0.2).rotateY(random() * 7).translate((random() - 0.5) * wide * 1.8, top + 0.008, (random() - 0.5) * long * 1.9), ['#f2c14a', '#ffe08a', '#d99a2b'][i % 3]);
  return mergeGeometries(parts);
}

/** One of its wheels, about its own middle: a wooden rim, red spokes and a brass hub. */
export function wagonWheel(): THREE.BufferGeometry {
  const parts = [painted(new THREE.TorusGeometry(0.39, 0.065, 8, 22).rotateY(Math.PI / 2), '#7a4526'), painted(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 10).rotateZ(Math.PI / 2), '#f0b63c')];
  for (let k = 0; k < 4; k++) parts.push(painted(new THREE.BoxGeometry(0.055, 0.74, 0.06).rotateX((k * Math.PI) / 4 + 0.2), '#d6503a'));
  for (const p of parts) p.deleteAttribute('uv');
  return mergeGeometries(parts);
}

/** A little market stall for the festival: a counter of lentils and jars between four posts, a barrel spring at each corner. The awning is `awningShape`. */
function stallShape(): THREE.BufferGeometry {
  const [{ long, wide, top }] = STEPS.stall, parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, colour: string) => { const p = painted(g, colour); p.deleteAttribute('uv'); parts.push(p); };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.03, h * 0.3)).translate(x, y, z), colour);
  box(wide * 1.7, 0.5, long * 1.75, 0, 0.27, 0, '#c98d4c'); box(wide * 1.86, 0.07, long * 1.9, 0, 0.55, 0, '#8a4a2a');
  for (let i = 0; i < 5; i++) for (const x of [-1, 1]) box(0.03, 0.4, 0.3, x * wide * 0.86, 0.28, (i - 2) * 0.39, i % 2 ? '#fff0cf' : '#d6452f');
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    box(0.08, 0.5, 0.08, x * (wide - 0.1), 0.78, z * (long - 0.1), '#8a4a2a');
    for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(0.075, 0.02, 6, 12).rotateX(Math.PI / 2 + 0.15).translate(x * (wide - 0.1), top - 0.2 + k * 0.05, z * (long - 0.1)), '#d9dde2');
  }
  for (const [i, colour] of ['#a3a044', '#e08a4a', '#7fb23f', '#ffd257'].entries()) { const z = (i - 1.5) * 0.5; add(new THREE.CylinderGeometry(0.2, 0.15, 0.13, 12).translate(0.3, 0.64, z), '#b97c40'); add(new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0.3, 0.7, z), colour); add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).translate(-0.35, 0.68, z), colour); }
  return mergeGeometries(parts);
}

/** Its striped awning, tight as a drum with a scalloped edge, about the height it stands at. */
function awningShape(): THREE.BufferGeometry {
  const [{ long, wide }] = STEPS.stall, stripes = 8, parts: THREE.BufferGeometry[] = [], each = (long * 2 + 0.16) / stripes;
  for (let i = 0; i < stripes; i++) {
    const colour = i % 2 ? '#fff3dc' : '#e2433a', z = (i - (stripes - 1) / 2) * each, sheet = new THREE.BoxGeometry(wide * 2 + 0.16, 0.05, each, 10, 1, 1).translate(0, 0, z), p = sheet.getAttribute('position');
    // (Highest in the middle.)
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + 0.1 * (1 - (p.getX(k) / (wide + 0.08)) ** 2) * (1 - (p.getZ(k) / (long + 0.08)) ** 2) - 0.1);
    sheet.computeVertexNormals();
    parts.push(painted(sheet, colour));
    for (const x of [-1, 1]) parts.push(painted(new THREE.CylinderGeometry(each / 2, each / 2, 0.035, 14).rotateZ(Math.PI / 2).translate(x * (wide + 0.08), -0.13, z), colour));
  }
  for (const p of parts) p.deleteAttribute('uv');
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

const THICK = 0.27;
/** A cheese on its edge, its flat sides facing left and right: a waxed rind with soft corners, and a painted face each side. */
function cheeseShape(): THREE.BufferGeometry {
  const r = WHEEL.r, edge: THREE.Vector2[] = [new THREE.Vector2(r - 0.12, -THICK)];
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; edge.push(new THREE.Vector2(r - 0.1 + 0.1 * Math.sin(a), -THICK + 0.1 - 0.1 * Math.cos(a))); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; edge.push(new THREE.Vector2(r - 0.1 + 0.1 * Math.cos(a), THICK - 0.1 + 0.1 * Math.sin(a))); }
  edge.push(new THREE.Vector2(r - 0.12, THICK));
  const rind = new THREE.LatheGeometry(edge, 40).toNonIndexed(), p = rind.getAttribute('position'), colour = new Float32Array(p.count * 3), c = new THREE.Color();
  // Red wax, with a band of bare cheese round the middle, so you see it turn.
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, a = Math.atan2(p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2), p.getX(i) + p.getX(i + 1) + p.getX(i + 2)); c.set(Math.floor((a / Math.PI + 1) * 5) % 5 === 0 ? '#ffd257' : Math.abs(y) < THICK * 0.6 ? '#e0452f' : '#c5331f'); for (let k = 0; k < 3; k++) c.toArray(colour, (i + k) * 3); }
  rind.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  const faces = [1, -1].map((s) => { const g = new THREE.CircleGeometry(r - 0.1, 36).toNonIndexed().rotateX(-s * Math.PI / 2).translate(0, s * (THICK + 0.004), 0); return g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3)); });
  const shape = mergeGeometries([rind, mergeGeometries(faces)], true);
  return shape.rotateZ(Math.PI / 2);
}

/** The cut face: gold, with holes and a proud word. */
function cheesePicture(random: () => number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d')!, fade = pen.createRadialGradient(128, 110, 20, 128, 128, 130);
  fade.addColorStop(0, '#ffe27a'); fade.addColorStop(0.75, '#fcc548'); fade.addColorStop(1, '#e79a2c');
  pen.fillStyle = fade; pen.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const a = random() * 7, d = 50 + random() * 66, r = 5 + random() * 11, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
    if (Math.abs(y - 128) < 34) continue;
    pen.fillStyle = '#d98a26'; pen.beginPath(); pen.ellipse(x, y, r, r * 0.86, a, 0, 7); pen.fill();
    pen.fillStyle = '#f0ab38'; pen.beginPath(); pen.ellipse(x + r * 0.15, y + r * 0.2, r * 0.75, r * 0.62, a, 0, 7); pen.fill();
  }
  pen.fillStyle = '#b32a1e'; pen.textAlign = 'center'; pen.font = '800 54px Sansita, sans-serif'; pen.fillText('CHEESE', 128, 146);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}
