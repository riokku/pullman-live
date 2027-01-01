import * as THREE from 'three';
import { Crowd } from './crowd';
import { box, painter, Parts, tube } from './gameDayKit';
import { BUSKER, marketGoers, marketOn, marketPreview, marketStalls, type Stall, WARES, type Wares } from './market';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';

const WIDE = 3, HIGH = 2.2, HALF = WIDE / 2, TABLE = 0.82;
const WOOD = '#a87c50', CREAM = '#f6ecd8';
const CANOPIES = ['#d9573f', '#f1e6cf', '#4f8a5b', '#e0ac3d', '#4d83a8', '#f1e6cf', '#b0577a'];
/** What the signs say, in the order of `WARES`; the last is the big one at the way in. */
const SIGNS = ['VEGGIES', 'BERRIES', 'FLOWERS', 'BREAD', 'HONEY', 'PLANTS', 'EGGS', 'CRAFTS', 'FARMERS MARKET'];

/** The farmers' market: it comes on by itself on Wednesday afternoons, or whenever its button's pressed. */
export class FarmersMarket {
  /** To hide it all for a while (a fight). What shows and hides with the market itself is inside. */
  readonly group = new THREE.Group();
  /** What a car can't drive through, while it's on. */
  readonly solid: { x: number; z: number; r: number }[];
  /** Called when it's switched on or off. */
  onChange: (() => void) | null = null;
  private readonly things = new THREE.Group();
  private readonly stalls = marketStalls();
  private asked: boolean | undefined = marketPreview(location.search);
  private today = false;
  private crowd: Crowd | null = null;
  private peopleIn = false;
  private built = false;
  private checkedAt = -Infinity;

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean) {
    this.group.name = 'farmers-market';
    this.group.add(this.things);
    this.things.visible = false;
    this.solid = [...this.stalls.map(({ x, z }) => ({ x, z, r: 1.5 })), { x: BUSKER.x, z: BUSKER.z, r: 0.5 }];
  }

  get on(): boolean { return this.asked ?? this.today; }

  toggle(): void { this.asked = !this.on; this.show(); }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible) this.crowd?.update(dt, view.x, view.z);
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    this.today = marketOn(date);
    if (this.things.visible !== this.on) this.show();
  }

  private show(): void {
    if (this.on && !this.built) { this.built = true; this.pitch(); }
    if (this.on && this.peopleIn && !this.crowd) {
      this.crowd = new Crowd(marketGoers(this.stalls, this.phone), this.groundAt, { basket: basketShape(), bouquet: bouquetShape(), guitar: guitarShape() });
      this.things.add(this.crowd.group);
    }
    this.things.visible = this.on;
    this.onChange?.();
  }

  private pitch(): void {
    const c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const place = ({ x, z, heading }: Omit<Stall, 'wares'>) => new THREE.Matrix4().compose(new THREE.Vector3(x, this.groundAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(up, heading), one);
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(shape, material, count);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => {};
      this.things.add(mesh);
      return mesh;
    };
    const canopies = many(canopyShape(), painter(), this.stalls.length), signs = many(signShape(), signPaint(), this.stalls.length);
    const says = new Float32Array(this.stalls.length);
    this.stalls.forEach((s, i) => {
      const at = place(s);
      canopies.setMatrixAt(i, at); canopies.setColorAt(i, c.set(CANOPIES[i % CANOPIES.length]));
      signs.setMatrixAt(i, at);
      says[i] = WARES.indexOf(s.wares);
    });
    signs.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(says, 1));
    for (const wares of WARES) {
      const selling = this.stalls.filter((s) => s.wares === wares), mesh = many(tableShape(wares), painter(), selling.length);
      selling.forEach((s, i) => { mesh.setMatrixAt(i, place(s)); mesh.setColorAt(i, c.set('#ffffff')); });
    }
    // The way in, off the front walk: a sign between two posts, with bunting, and the busker's open case.
    const { x } = BUSKER, gate = { x: x + 2, z: 105.6, heading: -Math.PI / 2 + 0.35 };
    const arch = many(archShape(), painter(), 1), name = many(new THREE.PlaneGeometry(3.3, 0.62).translate(0, 2.62, 0.05), signPaint(), 1);
    arch.setMatrixAt(0, place(gate)); arch.setColorAt(0, c.set('#4f8a5b')); name.setMatrixAt(0, place(gate));
    name.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array([SIGNS.length - 1]), 1));
    const guitarCase = many(caseShape(), painter(), 1);
    guitarCase.setMatrixAt(0, place({ x: BUSKER.x + 0.95 * Math.sin(BUSKER.face), z: BUSKER.z + 0.95 * Math.cos(BUSKER.face), heading: BUSKER.face })); guitarCase.setColorAt(0, c.set('#ffffff'));
  }
}

const BOARDS = ['#3f7a4c', '#9c3a4f', '#b0577a', '#9a6231', '#c08a25', '#3f7a4c', '#4d83a8', '#6b5b95', '#3f7a4c'];
/** White lettering on a painted board, each instance showing its `cell`th sign. */
export function signPaint(signs: readonly string[] = SIGNS, boards: readonly string[] = BOARDS): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, high = 96;
  canvas.width = 512; canvas.height = high * signs.length;
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  signs.forEach((word, i) => {
    pen.fillStyle = boards[i % boards.length];
    pen.fillRect(0, i * high, 512, high);
    pen.fillStyle = CREAM;
    pen.fillRect(8, i * high + 7, 496, 3); pen.fillRect(8, (i + 1) * high - 10, 496, 3);
    pen.font = `900 ${word.length > 8 ? 50 : 66}px Georgia, serif`;
    pen.fillText(word, 256, i * high + high / 2 + 3, 480);
  });
  const sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  const material = new THREE.MeshLambertMaterial({ map: sheet, side: THREE.DoubleSide });
  patchShader(material, `signs-${signs.length}`, (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(uv.x, 1.0 - (cell + 1.0 - uv.y) / ${signs.length.toFixed(1)});`);
  });
  return material;
}

/** A pop-up canopy with a scalloped edge in two colours. */
export function canopyShape(): THREE.BufferGeometry {
  const p = new Parts(), r = HALF * Math.SQRT2;
  p.dyed(new THREE.ConeGeometry(r * 1.03, 0.8, 4, 1, true).rotateY(Math.PI / 4).translate(0, HIGH + 0.5, 0));
  for (let side = 0; side < 4; side++) for (let i = 0; i < 10; i++) {
    const w = (WIDE * 1.03) / 10, flap = new THREE.CircleGeometry(w / 2, 6, Math.PI, Math.PI).scale(1, 1.5, 1);
    const strip = [new THREE.PlaneGeometry(w, 0.16).translate(0, 0.08, 0), flap];
    for (const shape of strip) {
      shape.translate(-HALF * 1.03 + w * (i + 0.5), HIGH - 0.06, HALF * 1.03).rotateY((side * Math.PI) / 2);
      if (i % 2) p.own(shape, CREAM); else p.dyed(shape);
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.own(box(0.06, HIGH, 0.06, x * (HALF - 0.05), HIGH / 2, z * (HALF - 0.05)), '#d8d5cc');
  return p.done();
}

/** Its sign, hung from the canopy's front edge. */
export function signShape(): THREE.BufferGeometry { return new THREE.PlaneGeometry(1.7, 0.32).translate(0, HIGH - 0.32, HALF * 1.03 + 0.03); }

/** A wooden crate of round things, tipped to the aisle. */
function crate(p: Parts, x: number, z: number, colours: readonly string[], size: number, random: () => number, y = TABLE + 0.04): void {
  const tip = (shape: THREE.BufferGeometry) => shape.rotateX(0.28).translate(x, y + 0.13, z);
  p.own(tip(box(0.52, 0.03, 0.4, 0, -0.07, 0)), WOOD).own(tip(box(0.52, 0.14, 0.03, 0, 0, 0.2)), WOOD).own(tip(box(0.52, 0.14, 0.03, 0, 0, -0.2)), WOOD);
  for (const side of [-1, 1]) p.own(tip(box(0.03, 0.14, 0.4, side * 0.26, 0, 0)), '#96683f');
  const across = Math.floor(0.46 / (size * 2)), down = Math.floor(0.36 / (size * 2));
  for (let i = 0; i < across; i++) for (let k = 0; k < down; k++) {
    const ball = new THREE.IcosahedronGeometry(size * (0.9 + 0.25 * random()), 0);
    p.own(tip(ball.translate((i - (across - 1) / 2) * size * 2, 0.04 + 0.02 * random(), (k - (down - 1) / 2) * size * 2)), colours[Math.floor(random() * colours.length)]);
  }
}

/** A cloth-covered table at the front, with a stall's wares on and round it. */
function tableShape(wares: Wares): THREE.BufferGeometry {
  const p = new Parts(), random = seededRandom(WARES.indexOf(wares) + 31), front = HALF - 0.42;
  const cloth = { veggies: '#f1e6cf', berries: '#e9d3d0', flowers: '#f6ecd8', bread: '#b84a4a', honey: '#4d83a8', plants: '#e7dcc4', eggs: '#d1a43a', crafts: '#8fa9b8' }[wares];
  p.own(box(2.5, 0.05, 0.8, 0, TABLE, front), cloth).own(box(2.5, 0.72, 0.03, 0, TABLE - 0.36, front + 0.4), cloth);
  for (const x of [-1, 1]) p.own(box(0.03, 0.72, 0.78, x * 1.24, TABLE - 0.36, front), cloth);
  const top = TABLE + 0.025, row = [-0.93, -0.31, 0.31, 0.93];
  if (wares === 'veggies') {
    crate(p, row[0], front, ['#c8402f', '#d9573f'], 0.055, random); crate(p, row[1], front, ['#5f9a45', '#79ad4f'], 0.07, random);
    crate(p, row[2], front, ['#e08a2c', '#eda043'], 0.05, random); crate(p, row[3], front, ['#7a4a86', '#8f5b96'], 0.07, random);
    // Sweetcorn and pumpkins in front.
    for (let i = 0; i < 5; i++) p.own(new THREE.CapsuleGeometry(0.04, 0.2, 2, 6).rotateX(Math.PI / 2 - 0.2).translate(-0.7 + i * 0.1, 0.42, front + 0.72), i % 2 ? '#e8c84d' : '#86ad52');
    p.own(box(0.6, 0.36, 0.42, -0.5, 0.18, front + 0.72), WOOD);
    for (const [x, r] of [[0.35, 0.19], [0.78, 0.15]]) p.own(new THREE.SphereGeometry(r, 8, 6).scale(1, 0.75, 1).translate(x, r * 0.75, front + 0.7), '#e07f2e').own(tube(0.02, 0.03, 0.08, 5, x, r * 1.6, front + 0.7), '#5f7a3c');
  } else if (wares === 'berries') {
    for (let i = 0; i < 8; i++) for (const k of [0, 1]) {
      const x = -1.05 + i * 0.3, z = front - 0.17 + k * 0.33, colour = ['#b32436', '#3d3f78', '#c93a52', '#e0a23a'][(i + k * 2) % 4];
      p.own(box(0.24, 0.1, 0.24, x, top + 0.05, z), '#8fb58a');
      for (let n = 0; n < 5; n++) p.own(new THREE.IcosahedronGeometry(0.052, 0).translate(x + (n % 2 ? 0.055 : -0.055) * (n < 4 ? 1 : 0), top + 0.12 + (n === 4 ? 0.03 : 0), z + (n < 2 ? 0.055 : -0.055) * (n < 4 ? 1 : 0)), colour);
    }
  } else if (wares === 'flowers') {
    for (const [x, y, z] of [[-0.95, top, front], [-0.45, top, front + 0.05], [0.05, top, front - 0.05], [0.5, top, front + 0.05], [0.98, top, front], [-0.8, 0, front + 0.72], [0, 0, front + 0.72], [0.8, 0, front + 0.72]]) {
      p.own(tube(0.13, 0.1, 0.26, 8, x, y + 0.13, z), '#b9c0c4');
      for (let n = 0; n < 9; n++) {
        const a = n * 2.4, r = 0.03 + 0.045 * Math.sqrt(n), h = 0.44 + 0.1 * random();
        p.own(new THREE.IcosahedronGeometry(0.058, 0).translate(x + Math.cos(a) * r * 1.3, y + h, z + Math.sin(a) * r * 1.3), ['#e7b53c', '#d6567d', '#f3ead6', '#8d6bb5', '#e07a45'][Math.floor(random() * 5)]);
        if (n < 4) p.own(new THREE.ConeGeometry(0.06, 0.24, 4).rotateX(Math.PI).translate(x + Math.cos(a) * 0.05, y + 0.34, z + Math.sin(a) * 0.05), '#6b9a4f');
      }
    }
  } else if (wares === 'bread') {
    for (let i = 0; i < 6; i++) p.own(new THREE.CapsuleGeometry(0.085, 0.2, 3, 7).rotateZ(Math.PI / 2).scale(1, 0.85, 1).translate(-0.98 + (i % 3) * 0.38, top + 0.07, front - 0.16 + Math.floor(i / 3) * 0.3), i % 2 ? '#c98a48' : '#b87438');
    for (let i = 0; i < 3; i++) p.own(tube(0.16, 0.13, 0.06, 10, 0.28 + i * 0.38, top + 0.03, front - 0.14), '#e0b577').own(tube(0.13, 0.13, 0.02, 10, 0.28 + i * 0.38, top + 0.07, front - 0.14), ['#a8323c', '#e0a23a', '#5b3f74'][i]);
    for (let i = 0; i < 7; i++) p.own(tube(0.055, 0.04, 0.07, 7, 0.2 + i * 0.14, top + 0.035, front + 0.2), i % 2 ? '#8a5a34' : '#d9a860');
  } else if (wares === 'honey') {
    for (let i = 0; i < 9; i++) for (const k of [0, 1]) {
      const x = -1 + i * 0.25, y = top + (k ? 0.2 : 0), z = front + (k ? -0.17 : 0.13);
      p.own(tube(0.065, 0.065, 0.15, 8, x, y + 0.075, z), ['#e39a25', '#c97a1c', '#a8323c'][(i + k) % 3]).own(tube(0.068, 0.068, 0.03, 8, x, y + 0.165, z), CREAM);
    }
    p.own(box(2.3, 0.2, 0.26, 0, top + 0.1, front - 0.17), WOOD);
  } else if (wares === 'plants') {
    for (let i = 0; i < 14; i++) {
      const low = i >= 8, x = low ? -1.05 + (i - 8) * 0.42 : -1.06 + i * 0.3, y = low ? 0 : top, z = low ? front + 0.7 : front + (i % 2 ? 0.16 : -0.14), big = low ? 1.5 : 1;
      p.own(tube(0.09 * big, 0.065 * big, 0.14 * big, 7, x, y + 0.07 * big, z), '#b8653c').own(new THREE.IcosahedronGeometry(0.13 * big, 0).translate(x, y + 0.24 * big, z), ['#6b9a4f', '#86ad52', '#4f8048'][i % 3]);
      if (i % 3 === 0) for (const a of [0, 2, 4]) p.own(new THREE.IcosahedronGeometry(0.04 * big, 0).translate(x + Math.cos(a) * 0.09 * big, y + 0.31 * big, z + Math.sin(a) * 0.09 * big), '#d6567d');
    }
  } else if (wares === 'eggs') {
    for (let i = 0; i < 4; i++) {
      const x = -0.95 + i * 0.42;
      p.own(box(0.34, 0.07, 0.24, x, top + 0.035, front + 0.1), '#9aa0a3');
      for (let n = 0; n < 8; n++) p.own(new THREE.SphereGeometry(0.032, 6, 5).scale(1, 1.25, 1).translate(x - 0.12 + (n % 4) * 0.08, top + 0.085, front + 0.05 + Math.floor(n / 4) * 0.1), ['#f3e6d2', '#d9b38c', '#c9d6cc'][(i + n) % 3]);
    }
    // Wheels of cheese, and a cool box for the meat.
    for (const [x, y] of [[0.8, 0], [0.8, 0.1], [1.06, 0]]) p.own(tube(0.14, 0.14, 0.09, 12, x, top + 0.05 + y, front), '#e8c15a');
    p.own(box(0.7, 0.42, 0.42, 0.6, 0.21, front + 0.72), '#4d83a8').own(box(0.72, 0.07, 0.44, 0.6, 0.45, front + 0.72), CREAM);
  } else {
    for (let i = 0; i < 7; i++) p.own(new THREE.LatheGeometry([[0.05, 0], [0.085, 0.06], [0.07, 0.14], [0.045, 0.17], [0.06, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 9).translate(-1.02 + i * 0.2, top, front + (i % 2 ? 0.15 : -0.1)), ['#5d8f8b', '#c98a5a', '#4d83a8', '#e7dcc4'][i % 4]);
    // Folded blankets, and a quilt hung behind.
    for (let i = 0; i < 4; i++) p.own(box(0.42, 0.06, 0.3, 0.78, top + 0.03 + i * 0.062, front), ['#b84a4a', '#e0ac3d', '#4f8a5b', '#6b5b95'][i]);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) p.own(box(0.3, 0.3, 0.02, -0.75 + i * 0.3, 1.85 - k * 0.3, -HALF + 0.08), ['#b84a4a', '#f1e6cf', '#4d83a8', '#e0ac3d'][(i * 2 + k * 3 + ((i * k) % 2)) % 4]);
  }
  // A cash box and a set of scales, and spare crates behind.
  p.own(box(0.5, 0.3, 0.38, -0.95, 0.15, -0.85), WOOD).own(box(0.5, 0.3, 0.38, -0.9, 0.46, -0.85), '#96683f');
  return p.done();
}

/** Two posts at the way in, with a board between them and bunting above. */
export function archShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (const side of [-1, 1]) p.own(box(0.12, 3.1, 0.12, side * 1.75, 1.55, 0), WOOD).own(tube(0.3, 0.24, 0.42, 9, side * 1.75, 0.21, 0.02), '#b8653c');
  p.dyed(box(3.4, 0.72, 0.06, 0, 2.62, 0));
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) p.own(new THREE.IcosahedronGeometry(0.1, 0).translate(side * 1.75 + Math.cos(i * 2.4) * 0.2, 0.48 + (i % 3) * 0.07, 0.02 + Math.sin(i * 2.4) * 0.2), i % 2 ? '#d6567d' : '#6b9a4f');
  for (let i = 0; i < 11; i++) p.own(new THREE.ConeGeometry(0.12, 0.26, 3, 1).scale(1, 1, 0.08).rotateX(Math.PI).translate(-1.55 + i * 0.31, 3.0 - 0.09 * Math.sin((i / 10) * Math.PI), 0.02), ['#d9573f', '#e0ac3d', '#4d83a8', CREAM][i % 4]);
  return p.done();
}

/** A shopping basket on the arm, with greens and a loaf in. */
function basketShape(): THREE.BufferGeometry {
  const p = new Parts();
  p.own(new THREE.TorusGeometry(0.14, 0.012, 4, 10, Math.PI).translate(0, -0.15, 0.02), '#96683f').own(tube(0.17, 0.13, 0.15, 9, 0, -0.22, 0.02), '#c29a62');
  p.own(new THREE.IcosahedronGeometry(0.085, 0).translate(-0.05, -0.13, 0.05), '#6b9a4f').own(new THREE.IcosahedronGeometry(0.06, 0).translate(0.07, -0.14, 0.06), '#d9573f');
  return p.own(new THREE.CapsuleGeometry(0.035, 0.2, 2, 6).rotateZ(0.7).translate(0.03, -0.08, -0.03), '#d9a860').done();
}

/** A bunch of flowers in paper. */
function bouquetShape(): THREE.BufferGeometry {
  const p = new Parts().own(new THREE.ConeGeometry(0.11, 0.32, 7, 1, true).rotateX(Math.PI).translate(0, 0.06, 0.05), '#e7dcc4');
  for (let i = 0; i < 8; i++) p.own(new THREE.IcosahedronGeometry(0.05, 0).translate(Math.cos(i * 2.4) * 0.028 * Math.sqrt(i) * 1.3, 0.25 + 0.02 * (i % 3), 0.05 + Math.sin(i * 2.4) * 0.028 * Math.sqrt(i) * 1.3), ['#e7b53c', '#d6567d', '#8d6bb5', '#f3ead6'][i % 4]);
  return p.done();
}

/** An acoustic guitar across the chest, its neck out to the player's left. */
export function guitarShape(): THREE.BufferGeometry {
  const p = new Parts(), round = (r: number, x: number, colour: string, deep: number, z: number) => p.own(new THREE.CylinderGeometry(r, r, deep, 12).rotateX(Math.PI / 2).translate(x, 0, z), colour);
  round(0.19, 0.06, '#c98a48', 0.09, 0); round(0.145, 0.3, '#c98a48', 0.09, 0); round(0.055, 0.2, '#3a2a20', 0.01, 0.048);
  p.own(box(0.5, 0.05, 0.03, 0.62, 0, 0.04), '#5b3b26').own(box(0.14, 0.075, 0.03, 0.93, 0, 0.03), '#3a2a20').own(box(0.03, 0.1, 0.02, 0.02, 0, 0.05), '#3a2a20');
  return p.done().rotateZ(0.35).translate(0, 0.02, 0.03);
}

/** An open guitar case with a few notes and coins in. */
function caseShape(): THREE.BufferGeometry {
  const p = new Parts().own(box(1.15, 0.09, 0.42, 0, 0.045, 0), '#2f2a2a').own(box(1.05, 0.02, 0.34, 0, 0.095, 0), '#a8323c').own(box(1.15, 0.42, 0.06, 0, 0.28, -0.25), '#2f2a2a');
  for (let i = 0; i < 4; i++) p.own(box(0.14, 0.008, 0.07, -0.3 + i * 0.19, 0.11, i % 2 ? 0.05 : -0.06).rotateY(0.02 * i), '#9fbf94');
  return p.done();
}
