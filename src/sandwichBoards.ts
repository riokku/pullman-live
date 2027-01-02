import * as THREE from 'three';
import { Crowd, type Visitor } from './crowd';
import type { MapPlace } from './data';
import type { Circle } from './drive/obstacles';
import { UNDER_WALL, type SidewalkPoint } from './downtownSidewalks';
import { isOpenAt } from './hours';
import { seededRandom } from './random';
import type { Season } from './seasons';
import { paintedFinish } from './storybook';
import { BEHIND_CURB } from './streetTrees';
import { box } from './vehicleKit';
import { Part } from './drive/streetKit';

/**
 * Chalk sandwich boards outside downtown's shops and restaurants, out while the shop's open, and
 * café tables against a few of their walls in the warm half of the year, with customers at them. Both are made up: nobody's
 * own board or menu is copied. See docs/decisions/0377-sandwich-boards.md.
 */

type Chalk = 'mug' | 'cone' | 'flowers' | 'pizza' | 'books' | 'tacos' | 'bike' | 'cake' | 'sushi' | 'bowl' | 'plate';
/** Whose board it is (its name on the map), what's chalked on it, the frame's colour, and the hours it's out if the map doesn't give the shop's. */
interface Board { shop: string; word: string; chalk: Chalk; frame: string; usual?: string }
export const BOARDS: readonly Board[] = [
  { shop: 'Pups & Cups Cafe', word: 'Coffee', chalk: 'mug', frame: '#3f8f8a' },
  { shop: "Neill's Coffee & Ice Cream", word: 'Ice cream', chalk: 'cone', frame: '#d9808f' },
  { shop: "Neill's Flowers", word: 'Flowers', chalk: 'flowers', frame: '#5f9a58' },
  { shop: 'Pizza Perfection', word: 'Pizza', chalk: 'pizza', frame: '#c6402f', usual: 'Mo-Su 11:00-21:00' },
  { shop: 'Brused books', word: 'Books', chalk: 'books', frame: '#3a66a8', usual: 'Mo-Sa 10:00-18:00' },
  { shop: 'Nayarit', word: 'Tacos', chalk: 'tacos', frame: '#e0902c' },
  { shop: 'B & L Bicycles', word: 'Bikes', chalk: 'bike', frame: '#3f79b5' },
  { shop: 'The Black Cypress Bar & Kitchen', word: 'Dinner', chalk: 'plate', frame: '#3b3a40' },
  { shop: 'Sugar Babe Bakery', word: 'Cake!', chalk: 'cake', frame: '#e08fb0' },
  { shop: "Mang's Sushi", word: 'Sushi', chalk: 'sushi', frame: '#b5473a', usual: 'Mo-Su 11:00-21:00' },
  { shop: 'Mela', word: 'Curry', chalk: 'bowl', frame: '#d99a2b', usual: 'Mo-Su 11:00-21:00' },
];
/** Who has tables out, what colour, and how far east the doors they'd stand in front of are (read off the models). */
export const TABLES: readonly { shop: string; colour: string; door?: number }[] = [
  { shop: 'Pups & Cups Cafe', colour: '#58a8a2' }, { shop: "Neill's Coffee & Ice Cream", colour: '#e59aa6', door: -288.3 }, { shop: 'Sugar Babe Bakery', colour: '#e8a3bf', door: -177 }, { shop: 'Nayarit', colour: '#e8a548' },
];
/** Tables are out in these seasons, unless there's snow. */
const WARM: readonly Season[] = ['spring', 'summer', 'fall'];

/** How far they keep from trees, lamp posts, benches, bike racks and bins (metres, middle to middle). */
export const BOARD_CLEAR = 1.3, TABLE_CLEAR = 2;
/** How far from its shop's middle a board or a table may be moved along the sidewalk to find room (metres). */
const FURTHEST = 7;
/** A table's middle from the wall, a chair's from the table, and the narrowest sidewalk they fit on with room to walk past (metres). */
const TABLE_FROM_WALL = 0.62, CHAIR_FROM_TABLE = 0.68;
export const NARROWEST = 3.6;
/** A table's middle keeps this far to the side of a door (metres). */
export const DOOR_CLEAR = 1.9;

/** Something standing on the sidewalk; `heading` turns its front (+z), which for a board is a side you read. */
export interface Spot { x: number; z: number; heading: number }
type Things = readonly { x: number; z: number }[];

/** The sidewalk outside a shop, nearest its middle first. */
function outside(stretches: readonly SidewalkPoint[][], shop: { x: number; z: number }): SidewalkPoint[] {
  const far = (p: SidewalkPoint) => Math.hypot(p.outer[0] - shop.x, p.outer[1] - shop.z);
  const own = stretches.map((s) => ({ s, near: Math.min(...s.filter((p) => p.shop).map(far)) })).sort((a, b) => a.near - b.near)[0];
  if (!own || own.near > 25) return [];
  const middle = own.s.filter((p) => p.shop).reduce((a, b) => (far(b) < far(a) ? b : a));
  return own.s.filter((p) => p.shop && p.width >= NARROWEST && Math.abs(p.along - middle.along) <= FURTHEST).sort((a, b) => Math.abs(a.along - middle.along) - Math.abs(b.along - middle.along));
}

const clear = (at: { x: number; z: number }, things: Things, by: number) => things.every((t) => Math.hypot(t.x - at.x, t.z - at.z) >= by);

/** Where each board stands: in line with the street trees and lamp posts, out of the way, to be read by people walking either way. */
export function boardSpots(stretches: readonly SidewalkPoint[][], places: readonly MapPlace[], things: Things): (Spot & { board: Board; hours: string })[] {
  const spots: (Spot & { board: Board; hours: string })[] = [];
  for (const board of BOARDS) {
    const shop = places.find((p) => p.n === board.shop);
    if (!shop) continue;
    for (const p of outside(stretches, shop)) {
      const nx = (p.outer[0] - p.curb[0]) / p.width, nz = (p.outer[1] - p.curb[1]) / p.width, at = { x: p.curb[0] + nx * BEHIND_CURB, z: p.curb[1] + nz * BEHIND_CURB };
      if (!clear(at, [...things, ...spots], BOARD_CLEAR)) continue;
      // (Turned a little towards the shops, as people set them down.)
      spots.push({ ...at, heading: Math.atan2(nz, -nx) + 0.14, board, hours: shop.h ?? board.usual ?? 'Mo-Sa 10:00-18:00' });
      break;
    }
  }
  return spots;
}

/** Two tables outside each café, against its wall, with a chair at each end. */
export function cafeTableSpots(stretches: readonly SidewalkPoint[][], places: readonly MapPlace[], things: Things): (Spot & { colour: string; hours: string })[] {
  const spots: (Spot & { colour: string; hours: string })[] = [];
  for (const { shop: name, colour, door } of TABLES) {
    const shop = places.find((p) => p.n === name);
    if (!shop) continue;
    let here = 0;
    for (const p of outside(stretches, shop)) {
      const nx = (p.outer[0] - p.curb[0]) / p.width, nz = (p.outer[1] - p.curb[1]) / p.width, out = p.width - UNDER_WALL - TABLE_FROM_WALL, at = { x: p.curb[0] + nx * out, z: p.curb[1] + nz * out };
      if (door !== undefined && Math.abs(at.x - door) < DOOR_CLEAR) continue;
      if (!clear(at, things, TABLE_CLEAR) || !clear(at, spots, 2.5)) continue;
      spots.push({ ...at, heading: Math.atan2(-nx, -nz), colour, hours: shop.h ?? 'Mo-Su 10:00-18:00' });
      if (++here === 2) break;
    }
  }
  return spots;
}

/** Who's sitting at a café's tables: two at the first, and one on their own at the second. */
export function customers(tables: readonly Spot[]): Visitor[] {
  return tables.flatMap(({ x, z, heading }, i) => (i ? [1] : [-1, 1]).map((side): Visitor => ({
    act: 'sit', x: x + Math.cos(heading) * CHAIR_FROM_TABLE * side, z: z - Math.sin(heading) * CHAIR_FROM_TABLE * side,
    face: Math.atan2(-side * Math.cos(heading), side * Math.sin(heading)), seat: 0.47, held: side > 0 ? 'cup' : undefined, grownUp: true,
  })));
}

/** Whether a board's out: its shop's open. */
export const boardOut = (hours: string, weekday: number, minutes: number): boolean => isOpenAt(hours, weekday, minutes) ?? false;
export const tablesOut = (season: Season, snow: boolean): boolean => !snow && WARM.includes(season);

/* the drawing */

const ACROSS = 4, DOWN = 3, CELL_WIDE = 200, CELL_TALL = 300;
const WIDE = 0.66, TALL = 1.05, LEAN = 0.2;
/** How long a knocked-over board lies there (seconds), and how far it's sent for each metre a second of the car's speed. */
const LIES = 25, SENT = 0.28;

interface Standing { spot: Spot; hours: string; mesh: THREE.Mesh; out: boolean; /** Seconds since it was knocked over, and which way it went. */ down: number | null; fx: number; fz: number; far: number }

/** Every board and table, standing on the sidewalk paving. */
export class SandwichBoards {
  readonly group = new THREE.Group();
  /** What a car bumps off: the tables. */
  readonly solid: Circle[];
  private readonly boards: Standing[];
  private readonly tables = new THREE.Group();
  private readonly cafes: { tables: Spot[]; hours: string; people: Crowd | null }[] = [];
  private peopleIn = false;
  private readonly tip = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();

  constructor(boards: ReturnType<typeof boardSpots>, tables: ReturnType<typeof cafeTableSpots>, private readonly groundAt: (x: number, z: number) => number, shadows: boolean) {
    this.group.name = 'sandwich-boards';
    const picture = chalkPictures(boards.map((b) => b.board)), material = new THREE.MeshLambertMaterial({ vertexColors: true, map: picture });
    this.boards = boards.map(({ board, hours, ...spot }, i) => {
      const mesh = new THREE.Mesh(boardShape(i, board.frame), material);
      this.group.add(mesh);
      return { spot, hours, mesh, out: true, down: null, fx: 0, fz: 0, far: 0 };
    });
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), set = new THREE.InstancedMesh(tableShape(), paint, tables.length), pots = new THREE.InstancedMesh(potShape(), paint, tables.length), m = new THREE.Matrix4(), c = new THREE.Color();
    paintedFinish(paint);
    tables.forEach(({ x, z, heading, colour }, i) => {
      m.makeRotationY(heading).setPosition(x, groundAt(x, z) + 0.015, z);
      set.setMatrixAt(i, m); set.setColorAt(i, c.set(colour));
      pots.setMatrixAt(i, m);
    });
    this.tables.add(set, pots);
    this.group.add(this.tables);
    for (const colour of new Set(tables.map((t) => t.colour))) { const own = tables.filter((t) => t.colour === colour); this.cafes.push({ tables: own, hours: own[0].hours, people: null }); }
    this.group.traverse((o) => { o.castShadow = o.receiveShadow = shadows; });
    this.solid = tables.flatMap(({ x, z, heading }) => [-CHAIR_FROM_TABLE, 0, CHAIR_FROM_TABLE].map((t) => ({ x: x + Math.cos(heading) * t, z: z - Math.sin(heading) * t, r: 0.32 })));
    for (const b of this.boards) this.stand(b);
  }

  setSeason(season: Season, snow: boolean): void { this.tables.visible = tablesOut(season, snow); }
  get tablesAreOut(): boolean { return this.tables.visible; }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; }

  /** The boards a circle touches, standing and out. */
  at(x: number, z: number, r: number): number[] { return this.boards.flatMap((b, i) => (b.out && b.down === null && Math.hypot(b.spot.x - x, b.spot.z - z) < r + 0.3 ? [i] : [])); }

  /** Sends one over, the way the car's going. */
  knock(i: number, fx: number, fz: number, speed: number): void { const way = Math.sign(speed) || 1; Object.assign(this.boards[i], { down: 0, fx: fx * way, fz: fz * way, far: Math.min(6, Math.abs(speed) * SENT) }); }

  /** Boards go out and in with their shops' hours (`weekday` from 0 for Sunday, `minutes` after midnight), and those knocked over are stood up again after a while. Cafés have customers while they're open and their tables are out. `view` is where people are looking. */
  update(dt: number, weekday: number, minutes: number, view: { x: number; z: number }): void {
    for (const [i, cafe] of this.cafes.entries()) {
      const busy = this.peopleIn && this.tablesAreOut && boardOut(cafe.hours, weekday, minutes);
      if (busy && !cafe.people) this.group.add((cafe.people = new Crowd(customers(cafe.tables), this.groundAt, { cup: cupShape() }, SEEDS[i % SEEDS.length])).group);
      if (!cafe.people) continue;
      cafe.people.group.visible = busy;
      if (busy) cafe.people.update(dt, view.x, view.z);
    }
    for (const b of this.boards) {
      b.mesh.visible = b.out = boardOut(b.hours, weekday, minutes);
      if (b.down === null) continue;
      b.down += dt;
      if (b.down > LIES) b.down = null;
      this.stand(b);
    }
  }

  private stand({ spot, mesh, down, fx, fz, far }: Standing): void {
    const flat = down === null ? 0 : Math.min(1, down / 0.35), slid = down === null ? 0 : far * (1 - Math.exp(-down * 3.5)), x = spot.x + fx * slid, z = spot.z + fz * slid, hop = flat < 1 ? Math.sin(flat * Math.PI) * 0.35 : 0;
    mesh.quaternion.setFromAxisAngle(this.axis.set(0, 1, 0), spot.heading + (down === null ? 0 : slid * 0.5));
    if (flat) mesh.quaternion.premultiply(this.tip.setFromAxisAngle(this.axis.set(fz, 0, -fx), (flat * Math.PI) / 2.15));
    mesh.position.set(x, this.groundAt(x, z) + 0.02 + hop + 0.1 * flat, z);
  }
}

/** Picked so the same people aren't at every café. */
const SEEDS = [12, 90907, 4021, 777713];

/** An A-frame: two leaning slates in a painted wooden frame, one picture on both, hinged at the top. */
function boardShape(cell: number, frame: string): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [], c = new THREE.Color();
  // (The last cell of the sheet is plain white, for the paint.)
  const white = [(ACROSS - 0.5) / ACROSS, 0.5 / DOWN];
  const add = (shape: THREE.BufferGeometry, paint: string, picture: boolean, side: number) => {
    const g = (shape.index ? shape.toNonIndexed() : shape).rotateX(-LEAN).translate(0, 0, TALL * Math.sin(LEAN));
    if (side < 0) g.rotateY(Math.PI);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv');
    c.set(paint);
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); colour.push(c.r, c.g, c.b);
      if (picture) uv.push(((cell % ACROSS) + t.getX(i)) / ACROSS, 1 - (Math.floor(cell / ACROSS) + 1 - t.getY(i)) / DOWN); else uv.push(...white);
    }
  };
  for (const side of [1, -1]) {
    add(new THREE.BoxGeometry(WIDE, TALL - 0.14, 0.03).translate(0, TALL / 2 + 0.07, -0.02), '#3a2c22', false, side);
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.075, TALL, 0.06).translate((x * (WIDE - 0.05)) / 2, TALL / 2, 0), frame, false, side);
    for (const y of [0.17, TALL - 0.04]) add(new THREE.BoxGeometry(WIDE + 0.02, 0.08, 0.06).translate(0, y, 0), frame, false, side);
    add(new THREE.PlaneGeometry(WIDE - 0.11, TALL - 0.27).translate(0, (TALL + 0.13) / 2, 0.005), '#ffffff', true, side);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return shape;
}

/** A round café table and two chairs, painted in white for each set's own colour to tint. */
function tableShape(): THREE.BufferGeometry {
  const part = new Part(), METAL = '#f4efe6', SHADE = '#cfc8bd';
  part.add(new THREE.CylinderGeometry(0.36, 0.34, 0.045, 18).translate(0, 0.74, 0), METAL);
  part.add(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8).translate(0, 0.37, 0), SHADE);
  part.add(new THREE.CylinderGeometry(0.05, 0.22, 0.05, 12).translate(0, 0.03, 0), SHADE);
  for (const side of [-1, 1]) {
    const x = side * CHAIR_FROM_TABLE;
    part.add(new THREE.CylinderGeometry(0.2, 0.19, 0.04, 14).translate(x, 0.45, 0), METAL);
    for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) part.add(box(0.03, 0.44, 0.03, x + dx, 0, dz), SHADE);
    // A curved back on the side away from the table, with a little slat in it.
    part.add(new THREE.TorusGeometry(0.19, 0.02, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(x + side * 0.18, 0.72, 0), METAL);
    for (const dz of [-0.19, 0.19]) part.add(box(0.035, 0.28, 0.035, x + side * 0.18, 0.45, dz), METAL);
    for (const dz of [-0.07, 0.07]) part.add(box(0.025, 0.42, 0.04, x + side * 0.18, 0.46, dz), METAL);
  }
  return part.finish(0.95);
}

/** A little pot of flowers, and two cups. */
function potShape(): THREE.BufferGeometry {
  const part = new Part(), random = seededRandom(377);
  part.add(new THREE.CylinderGeometry(0.06, 0.045, 0.09, 10).translate(0, 0.81, 0), '#c86a3c');
  part.add(new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.89, 0), '#5f9a48');
  for (let i = 0; i < 7; i++) { const a = i * 2.4; part.add(new THREE.IcosahedronGeometry(0.026, 0).translate(Math.cos(a) * 0.055, 0.92 + random() * 0.04, Math.sin(a) * 0.055), ['#f4c542', '#f7f1e6', '#e35f7a'][i % 3]); }
  for (const side of [-1, 1]) { part.add(new THREE.CylinderGeometry(0.035, 0.028, 0.06, 9).translate(side * 0.2, 0.795, 0.07), '#fbf6ec'); part.add(new THREE.CylinderGeometry(0.055, 0.045, 0.012, 10).translate(side * 0.2, 0.768, 0.07), '#fbf6ec'); }
  return part.finish(1);
}

/** A cup to hold, its handle to the side. */
function cupShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.045, 0.036, 0.09, 10), '#fbf6ec');
  part.add(new THREE.TorusGeometry(0.026, 0.008, 5, 8).translate(0.05, 0, 0), '#fbf6ec');
  return part.finish(1);
}

const WHITE = '#fbf4e4', YELLOW = '#ffd866', PINK = '#ffaac0', TEAL = '#8fdcd4', GREEN = '#b2e08a', ORANGE = '#ffb070', BROWN = '#d9a070';

/** All the boards on one sheet, drawn in chalk once the lettering has arrived. */
function chalkPictures(boards: readonly Board[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ACROSS * CELL_WIDE; canvas.height = DOWN * CELL_TALL;
  const pen = canvas.getContext('2d')!, picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  const draw = () => {
    const random = seededRandom(41);
    pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, canvas.width, canvas.height);
    boards.forEach((board, i) => {
      pen.save();
      pen.translate((i % ACROSS) * CELL_WIDE, Math.floor(i / ACROSS) * CELL_TALL);
      pen.beginPath(); pen.rect(0, 0, CELL_WIDE, CELL_TALL); pen.clip();
      pen.fillStyle = '#33413c'; pen.fillRect(0, 0, CELL_WIDE, CELL_TALL);
      // Old chalk, rubbed out.
      for (let k = 0; k < 16; k++) { pen.globalAlpha = 0.04; pen.fillStyle = WHITE; pen.beginPath(); pen.ellipse(random() * CELL_WIDE, random() * CELL_TALL, 20 + random() * 60, 6 + random() * 20, random() * 3, 0, 7); pen.fill(); }
      pen.globalAlpha = 1;
      pen.lineCap = pen.lineJoin = 'round';
      pen.strokeStyle = WHITE; pen.lineWidth = 3;
      pen.strokeRect(11, 11, CELL_WIDE - 22, CELL_TALL - 22);
      pen.textAlign = 'center'; pen.fillStyle = YELLOW;
      let size = 54;
      do { pen.font = `800 ${size}px Sansita, sans-serif`; size -= 2; } while (pen.measureText(board.word).width > CELL_WIDE - 44);
      pen.save(); pen.translate(CELL_WIDE / 2, 72); pen.rotate(-0.05); pen.fillText(board.word, 0, 0); pen.restore();
      pen.strokeStyle = PINK; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(48, 90); pen.quadraticCurveTo(100, 102, 152, 86); pen.stroke();
      pen.translate(CELL_WIDE / 2, 185);
      CHALKS[board.chalk](pen);
      pen.restore();
    });
    picture.needsUpdate = true;
  };
  draw();
  document.fonts?.load('800 54px Sansita').then(draw).catch(() => { /* The plain lettering stays. */ });
  return picture;
}

type Pen = CanvasRenderingContext2D;
function line(pen: Pen, colour: string, points: readonly number[], width = 6, close = false): void { pen.strokeStyle = colour; pen.lineWidth = width; pen.beginPath(); for (let i = 0; i < points.length; i += 2) pen[i ? 'lineTo' : 'moveTo'](points[i], points[i + 1]); if (close) pen.closePath(); pen.stroke(); }
function round(pen: Pen, colour: string, x: number, y: number, rx: number, ry = rx, fill = false, from = 0, to = Math.PI * 2): void { pen.beginPath(); pen.ellipse(x, y, rx, ry, 0, from, to); if (fill) { pen.fillStyle = colour; pen.fill(); } else { pen.strokeStyle = colour; pen.lineWidth = 6; pen.stroke(); } }

/** Each picture, in chalk strokes round the middle of its space. */
const CHALKS: Record<Chalk, (pen: Pen) => void> = {
  mug: (pen) => {
    line(pen, WHITE, [-38, -12, -32, 48, 24, 48, 30, -12], 6, true); round(pen, WHITE, 38, 16, 17, 17, false, -1.4, 1.5); round(pen, BROWN, -4, -12, 30, 7, true);
    for (const x of [-22, -4, 14]) { pen.strokeStyle = TEAL; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(x, -28); pen.bezierCurveTo(x - 12, -40, x + 12, -50, x, -64); pen.stroke(); }
    // A paw print on the mug.
    round(pen, PINK, -4, 26, 9, 7, true); for (const [x, y] of [[-15, 16], [-7, 10], [2, 10], [9, 17]]) round(pen, PINK, x, y, 4, 4, true);
  },
  cone: (pen) => { line(pen, BROWN, [-27, 0, 0, 72, 27, 0], 6, true); line(pen, BROWN, [-14, 2, 9, 48], 3); line(pen, BROWN, [14, 2, -9, 48], 3); round(pen, PINK, -15, -14, 21, 21, true); round(pen, TEAL, 17, -14, 21, 21, true); round(pen, WHITE, 0, -42, 22, 22, true); round(pen, '#ff6a6a', 4, -68, 8, 8, true); },
  flowers: (pen) => { for (const [x, y, c] of [[-38, -20, PINK], [0, -48, YELLOW], [38, -18, WHITE]] as const) { line(pen, GREEN, [x, y, x * 0.25, 62], 5); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; round(pen, c, x + Math.cos(a) * 14, y + Math.sin(a) * 14, 9, 9, true); } round(pen, ORANGE, x, y, 8, 8, true); } round(pen, GREEN, -20, 34, 13, 6, true); round(pen, GREEN, 22, 30, 13, 6, true); line(pen, PINK, [-16, 52, 16, 52], 6); },
  pizza: (pen) => { line(pen, YELLOW, [-44, -38, 0, 68, 44, -38], 6, true); round(pen, BROWN, 0, -40, 48, 13, true); for (const [x, y] of [[-14, -12], [15, -6], [0, 24]]) round(pen, '#ff7a5c', x, y, 10, 10, true); for (const [x, y] of [[2, -18], [-6, 8], [9, 12]]) round(pen, GREEN, x, y, 5, 3, true); },
  books: (pen) => { [[62, PINK, 0], [44, TEAL, 7], [26, YELLOW, -6], [8, ORANGE, 4]].forEach(([y, c, x]) => { pen.strokeStyle = c as string; pen.lineWidth = 6; pen.strokeRect(-46 + (x as number), (y as number) - 15, 88, 14); }); line(pen, WHITE, [0, -24, -40, -38, -40, -68, 0, -54, 40, -68, 40, -38], 6, true); line(pen, WHITE, [0, -24, 0, -54], 5); },
  tacos: (pen) => { for (const [x, y] of [[-16, -14], [18, 36]]) { round(pen, GREEN, x - 18, y - 17, 11, 9, true); round(pen, '#ff7a5c', x, y - 24, 11, 9, true); round(pen, GREEN, x + 18, y - 17, 11, 9, true); pen.fillStyle = '#33413c'; round(pen, YELLOW, x, y + 12, 38, 34, true, Math.PI, 0); for (const k of [-16, 2, 17]) round(pen, BROWN, x + k, y - 4 + Math.abs(k) * 0.3, 3, 3, true); } },
  bike: (pen) => { round(pen, WHITE, -38, 30, 27); round(pen, WHITE, 38, 30, 27); line(pen, TEAL, [-38, 30, -18, -12, 26, -12, 2, 30, -38, 30], 6); line(pen, TEAL, [2, 30, -22, -24], 6); line(pen, TEAL, [38, 30, 22, -30, 36, -36], 6); line(pen, YELLOW, [-34, -26, -12, -26], 8); },
  cake: (pen) => { line(pen, PINK, [-44, 4, -44, 54, 44, 54, 44, 4], 6, true); for (let x = -36; x <= 36; x += 18) round(pen, WHITE, x, 8, 9, 11, true); line(pen, TEAL, [-44, 34, 44, 34], 5); line(pen, YELLOW, [0, 0, 0, -30], 6); round(pen, ORANGE, 0, -44, 7, 11, true); round(pen, WHITE, 0, 64, 58, 5, true); },
  sushi: (pen) => { for (const [x, y, c] of [[-28, -8, ORANGE], [28, -8, '#ff7a5c'], [0, 38, GREEN]] as const) { round(pen, TEAL, x, y, 25); round(pen, WHITE, x, y, 19, 19, true); round(pen, c, x, y, 9, 9, true); } line(pen, BROWN, [-52, -62, 46, -40], 5); line(pen, BROWN, [-50, -50, 48, -34], 5); },
  bowl: (pen) => { round(pen, ORANGE, 0, 4, 48, 13, true); round(pen, TEAL, 0, 4, 48, 48, false, 0, Math.PI); line(pen, TEAL, [-48, 4, 48, 4], 6); line(pen, TEAL, [-16, 56, 16, 56], 7); round(pen, GREEN, -14, 0, 8, 4, true); round(pen, YELLOW, 14, 2, 8, 4, true); for (const x of [-18, 2, 20]) { pen.strokeStyle = WHITE; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(x, -18); pen.bezierCurveTo(x - 11, -30, x + 11, -42, x, -56); pen.stroke(); } },
  plate: (pen) => { round(pen, WHITE, 0, 8, 38); round(pen, TEAL, 0, 8, 24); line(pen, WHITE, [-62, -36, -62, 56], 5); for (const x of [-70, -62, -54]) line(pen, WHITE, [x, -36, x, -14], 4); line(pen, WHITE, [-70, -14, -54, -14], 4); line(pen, WHITE, [60, 56, 60, -34], 5); round(pen, WHITE, 62, -16, 6, 20, true); round(pen, GREEN, -6, 2, 9, 5, true); round(pen, ORANGE, 9, 12, 8, 8, true); },
};
