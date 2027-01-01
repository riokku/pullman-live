import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { box } from './vehicleKit';

/** The shapes of what people keep in their yards (see `yardOrnaments.ts`): each stands on the ground at the origin, facing +z. */
export type YardThing =
  | 'gnome' | 'flamingos' | 'birdbath' | 'bike' | 'toys' | 'wheelbarrow' | 'pumpkins' | 'scarecrow' | 'leaves' | 'snowman' | 'sled'
  | 'chairs' | 'barbecue' | 'trampoline' | 'vegetables' | 'laundry' | 'picnic' | 'paddling' | 'woodpile' | 'swings'
  | 'hoop' | 'chalk' | 'boat' | 'shovel'
  | 'dumpster' | 'mailboxes' | 'bikerack' | 'dogbags' | 'couch' | 'cornhole' | 'hammock' | 'volleyball';

const WOOD = '#9a6b45', DARK_WOOD = '#7a5236', STEEL = '#9da3a6', BLACK = '#33353a', WHITE = '#f6f1e6', RED = '#d1463c', CRIMSON = '#a3213c';
const GREEN = '#5d9a46', STRAW = '#dcb65c', PINK = '#f48fb0', BLUE = '#4f8fc9', YELLOW = '#f5c443', ORANGE = '#e8812c', EARTH = '#6d4a34';

const ball = (r: number, x: number, y: number, z: number, detail = 7) => new THREE.SphereGeometry(r, detail, Math.max(4, detail - 2)).translate(x, y, z);
const tube = (top: number, foot: number, tall: number, x: number, y: number, z: number, sides = 7) => new THREE.CylinderGeometry(top, foot, tall, sides).translate(x, y + tall / 2, z);
const cone = (r: number, tall: number, x: number, y: number, z: number, sides = 7) => new THREE.ConeGeometry(r, tall, sides).translate(x, y + tall / 2, z);
/** A straight pole from one point to another. */
function pole(a: [number, number, number], b: [number, number, number], r: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
  return new THREE.CylinderGeometry(r, r, way.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

function make(tall: number, build: (part: Part) => void): () => THREE.BufferGeometry {
  return () => { const part = new Part(); build(part); return part.finish(tall); };
}

export const YARD_SHAPES: Record<YardThing, () => THREE.BufferGeometry> = {
  // A garden gnome with a red hat, beside a toadstool. (Gnomes are a good bit bigger than life, to be spotted.)
  gnome: make(0.85, (p) => {
    p.add(tube(0.13, 0.19, 0.34, 0, 0.04, 0), BLUE);
    for (const x of [-0.08, 0.08]) p.add(box(0.12, 0.08, 0.2, x, 0, 0.05), DARK_WOOD);
    p.add(ball(0.12, 0, 0.45, 0), '#f1c19b');
    p.add(new THREE.ConeGeometry(0.13, 0.28, 6).rotateX(Math.PI).translate(0, 0.33, 0.08), WHITE);
    p.add(ball(0.035, 0, 0.45, 0.13, 5), '#e79a7c');
    p.add(cone(0.15, 0.36, 0, 0.5, -0.01), RED);
    p.add(tube(0.03, 0.045, 0.14, 0.34, 0, 0.1, 6), WHITE);
    p.add(new THREE.SphereGeometry(0.12, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.34, 0.13, 0.1), RED);
  }),
  // Two plastic flamingos, one with its head down.
  flamingos: make(1, (p) => {
    for (const [x, z, up] of [[-0.28, 0, 1], [0.32, 0.2, 0]]) {
      for (const s of [-0.05, 0.05]) p.add(pole([x + s, 0, z], [x + s, 0.5, z], 0.015), BLACK);
      p.add(ball(0.17, 0, 0, 0).scale(0.75, 0.75, 1.25).rotateX(0.2).translate(x, 0.58, z), PINK);
      p.add(cone(0.08, 0.2, 0, 0, 0, 5).rotateX(-1.7).translate(x, 0.6, z - 0.18), '#e8709a');
      const head: [number, number, number] = up ? [x, 1, z + 0.28] : [x, 0.3, z + 0.42];
      p.add(pole([x, 0.62, z + 0.14], head, 0.035), PINK);
      p.add(ball(0.065, ...head, 6), PINK);
      p.add(cone(0.035, 0.13, 0, 0, 0, 5).rotateX(up ? 2 : 2.8).translate(head[0], head[1] - 0.02, head[2] + 0.07), BLACK);
    }
  }),
  birdbath: make(0.95, (p) => {
    p.add(tube(0.17, 0.23, 0.1, 0, 0, 0, 8), '#c9c3b5');
    p.add(tube(0.08, 0.13, 0.55, 0, 0.1, 0, 8), '#d8d2c4');
    p.add(tube(0.4, 0.16, 0.16, 0, 0.65, 0, 10), '#d8d2c4');
    p.add(tube(0.34, 0.34, 0.015, 0, 0.805, 0, 10), '#8cc3d8');
    p.add(ball(0.07, 0.3, 0.89, 0.1, 6).scale(1, 1, 1), '#7c5a48');
    p.add(ball(0.05, 0.27, 0.97, 0.13, 5), '#8a6552');
  }),
  // A child's bike, standing.
  bike: make(0.9, (p) => {
    for (const z of [-0.42, 0.42]) {
      p.add(new THREE.TorusGeometry(0.27, 0.035, 5, 12).rotateY(Math.PI / 2).translate(0, 0.3, z), BLACK);
      p.add(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 6).rotateZ(Math.PI / 2).translate(0, 0.3, z), STEEL);
    }
    for (const [a, b] of [[[0, 0.3, -0.42], [0, 0.62, -0.16]], [[0, 0.62, -0.16], [0, 0.66, 0.3]], [[0, 0.3, 0], [0, 0.66, 0.3]], [[0, 0.3, 0], [0, 0.72, -0.2]], [[0, 0.3, -0.42], [0, 0.3, 0]], [[0, 0.3, 0.42], [0, 0.82, 0.26]]] as [[number, number, number], [number, number, number]][]) p.add(pole(a, b, 0.03), RED);
    p.add(box(0.12, 0.05, 0.24, 0, 0.72, -0.2), BLACK);
    p.add(box(0.5, 0.035, 0.035, 0, 0.82, 0.25), STEEL);
    p.add(box(0.28, 0.17, 0.2, 0, 0.62, 0.42), WHITE);
    p.add(pole([0.02, 0.3, -0.05], [0.26, 0, -0.1], 0.015), STEEL);
  }),
  // A ball, a tricycle and a toy truck left on the grass.
  toys: make(0.7, (p) => {
    p.add(ball(0.17, -0.55, 0.17, 0.35, 9), YELLOW);
    p.add(new THREE.TorusGeometry(0.168, 0.02, 4, 12).rotateY(0.6).translate(-0.55, 0.17, 0.35), BLUE);
    p.add(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10).rotateZ(Math.PI / 2).translate(0.3, 0.19, 0.3), BLACK);
    for (const x of [0.12, 0.48]) p.add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8).rotateZ(Math.PI / 2).translate(x, 0.12, -0.3), BLACK);
    p.add(pole([0.3, 0.2, 0.3], [0.3, 0.58, 0.2], 0.03), RED);
    p.add(pole([0.3, 0.32, 0.26], [0.3, 0.16, -0.3], 0.04), RED);
    p.add(box(0.36, 0.03, 0.03, 0.3, 0.57, 0.2), WHITE);
    p.add(box(0.2, 0.05, 0.2, 0.3, 0.3, -0.12), YELLOW);
    p.add(box(0.2, 0.1, 0.42, -0.3, 0.08, -0.45), ORANGE);
    p.add(box(0.2, 0.14, 0.14, -0.3, 0.18, -0.31), BLUE);
    for (const x of [-0.41, -0.19]) for (const z of [-0.58, -0.32]) p.add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 7).rotateZ(Math.PI / 2).translate(x, 0.06, z), BLACK);
  }),
  // A wheelbarrow full of petunias.
  wheelbarrow: make(0.8, (p) => {
    p.add(new THREE.CylinderGeometry(0.42, 0.26, 0.3, 4).rotateY(Math.PI / 4).scale(0.9, 1, 1.25).translate(0, 0.5, 0), GREEN);
    p.add(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 9).rotateZ(Math.PI / 2).translate(0, 0.18, 0.55), BLACK);
    for (const x of [-0.17, 0.17]) { p.add(pole([x * 0.5, 0.2, 0.55], [x * 1.5, 0.52, -0.85], 0.03), WOOD); p.add(pole([x, 0.4, -0.25], [x, 0, -0.35], 0.025), BLACK); }
    for (let i = 0; i < 9; i++) p.add(ball(0.12, Math.cos(i * 2.4) * 0.2 * Math.sqrt(i / 4), 0.7 + (i % 3) * 0.04, Math.sin(i * 2.4) * 0.27 * Math.sqrt(i / 4), 5), [PINK, '#9a6bd0', GREEN, WHITE][i % 4]);
  }),
  pumpkins: make(0.6, (p) => {
    for (const [x, z, r, c] of [[0, 0, 0.3, ORANGE], [0.45, 0.2, 0.21, '#f0a03c'], [-0.4, 0.25, 0.24, ORANGE], [0.15, 0.48, 0.15, WHITE]] as [number, number, number, string][]) {
      for (let i = 0; i < 6; i++) p.add(ball(r * 0.62, 0, 0, 0, 6).scale(1, 1.15, 1).translate(x + Math.cos(i * Math.PI / 3) * r * 0.45, r * 0.66, z + Math.sin(i * Math.PI / 3) * r * 0.45), c);
      p.add(tube(0.025, 0.045, r * 0.4, x, r * 1.25, z, 5), '#6f8a3c');
    }
  }),
  // A scarecrow in a crimson shirt, beside a straw bale with a pumpkin on it.
  scarecrow: make(1.8, (p) => {
    p.add(pole([0, 0, 0], [0, 1.5, 0], 0.04), DARK_WOOD);
    p.add(pole([-0.62, 1.15, 0], [0.62, 1.15, 0], 0.035), DARK_WOOD);
    p.add(tube(0.17, 0.2, 0.5, 0, 0.72, 0), CRIMSON);
    for (const way of [-1, 1]) {
      p.add(new THREE.CylinderGeometry(0.08, 0.11, 0.42, 6).rotateZ(Math.PI / 2).translate(way * 0.33, 1.15, 0), CRIMSON);
      p.add(cone(0.08, 0.16, 0, 0, 0, 5).rotateZ(way * Math.PI / 2).translate(way * 0.58, 1.15, 0), STRAW);
      p.add(tube(0.09, 0.08, 0.5, way * 0.1, 0.24, 0, 6), '#4b6a93');
    }
    p.add(ball(0.17, 0, 1.43, 0), '#e6cf9c');
    p.add(tube(0.3, 0.3, 0.03, 0, 1.53, 0, 9), STRAW);
    p.add(tube(0.12, 0.17, 0.18, 0, 1.55, 0, 8), STRAW);
    for (const x of [-0.06, 0.06]) p.add(ball(0.022, x, 1.45, 0.155, 4), BLACK);
    p.add(box(0.85, 0.4, 0.45, 0.75, 0, 0.25), STRAW);
    for (const x of [0.55, 0.95]) p.add(box(0.03, 0.42, 0.47, x, 0, 0.25), '#b98d3c');
    p.add(ball(0.17, 0.8, 0.53, 0.25, 8).scale(1, 1, 1), ORANGE);
  }),
  // A pile of raked leaves with the rake stuck in it.
  leaves: make(0.7, (p) => {
    const colours = ['#d98a32', '#c75b2a', '#e5b23f', '#b8452f'];
    p.add(new THREE.SphereGeometry(0.8, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 0.9), colours[0]);
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 34), h = Math.sqrt(Math.max(0, 1 - r * r)) * 0.44;
      p.add(new THREE.OctahedronGeometry(0.13, 0).scale(1, 0.4, 1).rotateX(a).translate(Math.cos(a) * r * 0.95, h + 0.05, Math.sin(a) * r * 0.85), colours[i % 4]);
    }
    p.add(pole([0.1, 0.35, 0.1], [0.75, 1.35, -0.3], 0.02), WOOD);
  }),
  snowman: make(1.6, (p) => {
    const SNOW = '#f5f8fc';
    for (const [y, r] of [[0.36, 0.42], [0.92, 0.31], [1.34, 0.21]]) p.add(ball(r, 0, y, 0, 9), SNOW);
    p.add(new THREE.TorusGeometry(0.2, 0.05, 5, 10).rotateX(Math.PI / 2).translate(0, 1.16, 0), CRIMSON);
    p.add(box(0.09, 0.3, 0.05, 0.13, 0.86, 0.24), CRIMSON);
    p.add(cone(0.035, 0.2, 0, 0, 0, 5).rotateX(Math.PI / 2).translate(0, 1.34, 0.2), ORANGE);
    for (const x of [-0.07, 0.07]) p.add(ball(0.026, x, 1.41, 0.185, 4), BLACK);
    for (const y of [0.84, 0.98]) p.add(ball(0.028, 0, y, 0.305, 4), BLACK);
    for (const way of [-1, 1]) p.add(pole([way * 0.25, 1, 0], [way * 0.68, 1.3, 0.05], 0.018), DARK_WOOD);
    p.add(tube(0.24, 0.24, 0.03, 0, 1.5, 0, 9), '#6c7075');
    p.add(tube(0.15, 0.16, 0.22, 0, 1.52, 0, 9), '#6c7075');
  }),
  // A wooden sled with a red cushion, and a snow shovel stuck in the snow.
  sled: make(1, (p) => {
    for (const x of [-0.2, 0.2]) { p.add(box(0.04, 0.05, 1.05, x, 0.06, 0), RED); p.add(pole([x, 0.08, 0.5], [x, 0.3, 0.68], 0.022), RED); }
    for (const x of [-0.18, 0, 0.18]) p.add(box(0.14, 0.03, 1, x, 0.2, 0), WOOD);
    for (const z of [-0.35, 0.3]) p.add(box(0.44, 0.1, 0.05, 0, 0.1, z), WOOD);
    p.add(pole([0.62, 0.2, 0], [0.68, 1.15, -0.12], 0.02), WOOD);
    p.add(box(0.42, 0.42, 0.04, 0.61, 0, 0.02), BLUE);
  }),
  // Two slatted lawn chairs, in crimson and grey, with a little table between.
  chairs: make(1, (p) => {
    for (const [x, turn, colour] of [[-0.72, 0.3, CRIMSON], [0.72, -0.3, '#8d9196']] as [number, number, string][]) {
      const put = (g: THREE.BufferGeometry, c = colour) => p.add(g.rotateY(turn).translate(x, 0, 0), c);
      for (let i = -2; i <= 2; i++) put(box(0.1, 0.85 - Math.abs(i) * 0.07, 0.03, i * 0.115, 0, 0).rotateX(-0.35).translate(0, 0.27, -0.2));
      for (let i = 0; i < 4; i++) put(box(0.56, 0.03, 0.12, 0, 0.3 + i * 0.035, -0.12 + i * 0.14));
      for (const s of [-0.33, 0.33]) { put(box(0.12, 0.03, 0.75, s, 0.57, 0.02)); put(box(0.05, 0.57, 0.07, s, 0, 0.3)); put(box(0.05, 0.57, 0.07, s, 0, -0.28)); }
    }
    p.add(tube(0.25, 0.25, 0.04, 0, 0.4, 0.1, 8), WOOD);
    p.add(tube(0.04, 0.07, 0.4, 0, 0, 0.1, 6), DARK_WOOD);
    p.add(tube(0.045, 0.035, 0.13, 0.08, 0.44, 0.12, 6), YELLOW);
  }),
  // A round charcoal barbecue on three legs.
  barbecue: make(1.1, (p) => {
    for (let i = 0; i < 3; i++) { const a = i * 2.1; p.add(pole([Math.cos(a) * 0.16, 0.62, Math.sin(a) * 0.16], [Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33], 0.02), STEEL); }
    p.add(new THREE.SphereGeometry(0.32, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.84, 0), BLACK);
    p.add(new THREE.SphereGeometry(0.33, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.85, 0), RED);
    p.add(box(0.14, 0.04, 0.04, 0, 1.1, 0), DARK_WOOD);
    p.add(box(0.3, 0.03, 0.34, 0.5, 0.8, 0), WOOD);
    p.add(box(0.03, 0.02, 0.4, 0.5, 0.84, 0.05), STEEL);
  }),
  trampoline: make(2.2, (p) => {
    p.add(tube(1.75, 1.75, 0.03, 0, 0.78, 0, 16), '#3f434b');
    p.add(new THREE.TorusGeometry(1.85, 0.12, 5, 18).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.8, 0), BLUE);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, x = Math.cos(a) * 1.92, z = Math.sin(a) * 1.92;
      p.add(pole([x, 0, z], [x, 2.2, z], 0.04), STEEL);
      p.add(pole([x, 2.17, z], [Math.cos(a + Math.PI / 3) * 1.92, 2.17, Math.sin(a + Math.PI / 3) * 1.92], 0.03), BLUE);
      // The net, as a few thin cords.
      for (const y of [1.15, 1.5, 1.85]) p.add(pole([x, y, z], [Math.cos(a + Math.PI / 3) * 1.92, y, Math.sin(a + Math.PI / 3) * 1.92], 0.008), '#5b6068');
    }
  }),
  // Two raised beds: beans on canes, and rows of lettuce and carrots.
  vegetables: make(1.6, (p) => {
    for (const x of [-0.8, 0.8]) {
      p.add(box(1.15, 0.3, 2.5, x, 0, 0), WOOD);
      p.add(box(1.03, 0.04, 2.38, x, 0.28, 0), EARTH);
    }
    for (let i = 0; i < 4; i++) {
      const z = -0.9 + i * 0.6;
      p.add(pole([-1.1, 0.3, z], [-0.8, 1.5, z], 0.018), WOOD);
      p.add(pole([-0.5, 0.3, z], [-0.8, 1.5, z], 0.018), WOOD);
      for (let k = 0; k < 4; k++) p.add(new THREE.OctahedronGeometry(0.17, 0).translate(-0.8 + (k % 2 ? 0.2 : -0.2) * (1.2 - k * 0.3), 0.5 + k * 0.25, z + (k % 2) * 0.08), k === 2 ? '#7fb356' : GREEN);
      for (const [dx, c] of [[-0.3, '#8fc25c'], [0.02, '#4f8f42'], [0.32, '#a8cf6a']] as [number, string][]) p.add(new THREE.OctahedronGeometry(0.15, 0).scale(1, 0.75, 1).translate(0.8 + dx, 0.4, z), c);
    }
    p.add(pole([-0.8, 1.5, -1.0], [-0.8, 1.5, 1.0], 0.018), WOOD);
  }),
  // A washing line: two posts, and a wash hung out.
  laundry: make(1.9, (p) => {
    for (const x of [-1.9, 1.9]) { p.add(pole([x, 0, 0], [x, 1.9, 0], 0.045), STEEL); p.add(pole([x, 1.85, -0.45], [x, 1.85, 0.45], 0.03), STEEL); }
    for (const z of [-0.4, 0.4]) p.add(pole([-1.9, 1.84, z], [1.9, 1.84, z], 0.01), WHITE);
    for (const [x, z, w, h, c] of [[-1.25, 0.4, 0.95, 1, WHITE], [-0.3, 0.4, 0.45, 0.6, CRIMSON], [0.35, 0.4, 0.5, 0.65, BLUE], [1.15, 0.4, 0.8, 0.9, '#f3d9a4'], [-1, -0.4, 0.45, 0.6, YELLOW], [-0.35, -0.4, 0.4, 0.85, '#4b6a93'], [0.8, -0.4, 1, 1.05, '#cfe3ee']] as [number, number, number, number, string][]) p.add(box(w, h, 0.025, x, 1.84 - h, z).rotateX(0), c);
  }),
  // A picnic table under a striped umbrella.
  picnic: make(2.4, (p) => {
    p.add(box(1.7, 0.05, 0.75, 0, 0.72, 0), WOOD);
    for (const z of [-0.68, 0.68]) p.add(box(1.7, 0.05, 0.28, 0, 0.42, z), WOOD);
    for (const x of [-0.6, 0.6]) { p.add(box(0.07, 0.06, 1.5, x, 0.37, 0), DARK_WOOD); for (const way of [-1, 1]) p.add(pole([x, 0.72, way * 0.2], [x, 0, way * 0.6], 0.035), DARK_WOOD); }
    p.add(pole([0, 0, 0], [0, 2.4, 0], 0.025), WHITE);
    for (let i = 0; i < 8; i++) p.add(new THREE.ConeGeometry(1.35, 0.5, 1, 1, true, i * Math.PI / 4, Math.PI / 4).translate(0, 2.12, 0), i % 2 ? WHITE : CRIMSON);
    for (let i = 0; i < 8; i++) p.add(new THREE.ConeGeometry(1.33, 0.49, 1, 1, true, i * Math.PI / 4, Math.PI / 4).scale(-1, 1, 1).translate(0, 2.1, 0), i % 2 ? '#e3dccb' : '#85203a');
  }),
  paddling: make(0.5, (p) => {
    for (const [y, c] of [[0.1, BLUE], [0.28, YELLOW]] as [number, string][]) p.add(new THREE.TorusGeometry(1.05, 0.12, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0), c);
    p.add(tube(1, 1, 0.02, 0, 0.24, 0, 16), '#7fd0e6');
    p.add(ball(0.11, 0.35, 0.3, 0.2), YELLOW);
    p.add(ball(0.07, 0.35, 0.44, 0.26), YELLOW);
    p.add(new THREE.TorusGeometry(0.24, 0.08, 5, 10).rotateX(Math.PI / 2).translate(-0.4, 0.28, -0.25), PINK);
  }),
  // Split logs stacked between two posts.
  woodpile: make(1.1, (p) => {
    for (const x of [-0.95, 0.95]) p.add(box(0.08, 1.1, 0.08, x, 0, 0), DARK_WOOD);
    for (let row = 0; row < 5; row++) for (let i = 0; i < 9 - (row % 2); i++) {
      const x = -0.8 + i * 0.2 + (row % 2) * 0.1, y = 0.1 + row * 0.18;
      p.add(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 6, 1, true).rotateX(Math.PI / 2).translate(x, y, 0), (i + row) % 3 ? '#85604a' : '#6f4e3b');
      for (const way of [-1, 1]) p.add(new THREE.CircleGeometry(0.098, 6).rotateY(way > 0 ? 0 : Math.PI).translate(x, y, way * 0.25), (i * 7 + row) % 4 ? '#e2bd88' : '#d1a56c');
    }
  }),
  // A wooden frame with two swings.
  swings: make(2.3, (p) => {
    for (const x of [-1.6, 1.6]) for (const z of [-0.9, 0.9]) p.add(pole([x * 1.08, 0, z], [x, 2.25, 0], 0.06), WOOD);
    p.add(pole([-1.75, 2.25, 0], [1.75, 2.25, 0], 0.07), DARK_WOOD);
    for (const [x, c] of [[-0.65, RED], [0.65, BLUE]] as [number, string][]) {
      for (const s of [-0.2, 0.2]) p.add(pole([x + s, 2.22, 0], [x + s, 0.52, 0.06], 0.012), STEEL);
      p.add(box(0.48, 0.04, 0.2, x, 0.5, 0.06), c);
    }
  }),
  // A basketball hoop on a pole with its backboard over the driveway, and the ball left under it.
  hoop: make(3, (p) => {
    p.add(box(0.7, 0.16, 0.5, 0, 0, -0.1), BLACK);
    p.add(pole([0, 0.1, -0.1], [0, 2.2, -0.1], 0.05), STEEL);
    p.add(pole([0, 2.05, -0.1], [0, 2.4, 0.42], 0.045), STEEL);
    p.add(box(1.05, 0.68, 0.04, 0, 2.15, 0.44), WHITE);
    for (const [w, h, x, y] of [[0.4, 0.03, 0, 2.3], [0.4, 0.03, 0, 2.57], [0.03, 0.3, -0.185, 2.3], [0.03, 0.3, 0.185, 2.3]]) p.add(box(w, h, 0.01, x, y, 0.467), RED);
    p.add(new THREE.TorusGeometry(0.18, 0.018, 4, 12).rotateX(Math.PI / 2).translate(0, 2.3, 0.66), ORANGE);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.add(pole([Math.cos(a) * 0.175, 2.29, 0.66 + Math.sin(a) * 0.175], [Math.cos(a + 0.35) * 0.1, 1.98, 0.66 + Math.sin(a + 0.35) * 0.1], 0.008), WHITE); }
    p.add(ball(0.12, 0.34, 0.12, 0.75, 8), ORANGE);
  }),
  // A hopscotch, a sun and a flower in coloured chalk, flat on the driveway, and the chalk beside them.
  chalk: make(0.2, (p) => {
    const line = (x0: number, z0: number, x1: number, z1: number, c: string, w = 0.05) => {
      const long = Math.hypot(x1 - x0, z1 - z0);
      p.add(new THREE.PlaneGeometry(w, long + w).rotateX(-Math.PI / 2).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, 0.075, (z0 + z1) / 2), c);
    };
    const square = (x: number, z: number, c: string) => { for (const s of [-0.16, 0.16]) { line(x - 0.16, z + s, x + 0.16, z + s, c); line(x + s, z - 0.16, x + s, z + 0.16, c); } };
    const round = (x: number, z: number, r: number, c: string) => { for (let i = 0; i < 10; i++) { const a = i * 0.628, b = a + 0.628; line(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r, c, 0.045); } };
    const at = (i: number) => 0.95 - i * 0.33;
    [[0], [0], [-1, 1], [0], [-1, 1], [0]].forEach((xs, i) => xs.forEach((x) => square(-0.4 + x * 0.165, at(i), [PINK, '#fdf6d8', '#8fc6ee', YELLOW, '#a7dd9a', PINK][i])));
    round(0.5, -0.45, 0.17, YELLOW);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(0.5 + Math.cos(a) * 0.23, -0.45 + Math.sin(a) * 0.23, 0.5 + Math.cos(a) * 0.34, -0.45 + Math.sin(a) * 0.34, YELLOW); }
    for (let i = 0; i < 5; i++) { const a = i * 1.257; round(0.5 + Math.cos(a) * 0.12, 0.35 + Math.sin(a) * 0.12, 0.08, PINK); }
    line(0.5, 0.5, 0.5, 0.85, '#a7dd9a');
    for (const [x, z, c] of [[0.1, 0.6, PINK], [0.16, 0.68, BLUE], [0.05, 0.7, YELLOW]] as [number, number, string][]) p.add(box(0.03, 0.03, 0.11, x, 0.07, z), c);
  }),
  // An aluminium fishing boat on its trailer, the hitch towards the street.
  boat: make(1.5, (p) => {
    for (const x of [-0.42, 0.42]) p.add(box(0.06, 0.06, 2.6, x, 0.32, -0.3), STEEL);
    for (const s of [-1, 1]) {
      p.add(pole([s * 0.42, 0.35, 0.95], [0, 0.35, 1.95], 0.035), STEEL);
      p.add(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 10).rotateZ(Math.PI / 2).translate(s * 0.68, 0.22, -0.45), BLACK);
      p.add(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 8).rotateZ(Math.PI / 2).translate(s * 0.69, 0.22, -0.45), STEEL);
      p.add(box(0.2, 0.04, 0.6, s * 0.69, 0.47, -0.45), RED);
    }
    p.add(box(0.06, 0.34, 0.06, 0, 0, 1.75), STEEL);
    // The hull: a ring at the keel and one at the rim, drawing in to the bow.
    const keel: [number, number][] = [[-0.38, -1.5], [-0.38, 0.5], [0, 1.25], [0.38, 0.5], [0.38, -1.5]], rim: [number, number][] = [[-0.6, -1.55], [-0.6, 0.45], [0, 1.6], [0.6, 0.45], [0.6, -1.55]];
    const skin = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], colour: string) =>
      p.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c], 3)), colour);
    keel.forEach(([x, z], i) => {
      const [x1, z1] = keel[(i + 1) % 5], [rx, rz] = rim[i], [rx1, rz1] = rim[(i + 1) % 5], y = 0.42, mid = 0.72, top = 0.95, m = (a: number, b: number, t: number) => a + (b - a) * t;
      skin([x, y, z], [x1, y, z1], [m(x1, rx1, 0.55), mid, m(z1, rz1, 0.55)], [m(x, rx, 0.55), mid, m(z, rz, 0.55)], '#3f6f5a');
      skin([m(x, rx, 0.55), mid, m(z, rz, 0.55)], [m(x1, rx1, 0.55), mid, m(z1, rz1, 0.55)], [rx1, top, rz1], [rx, top, rz], '#c6ccce');
      p.add(pole([rx, top, rz], [rx1, top, rz1], 0.025), WHITE);
    });
    p.add(box(0.8, 0.02, 2, 0, 0.5, -0.5), '#8f979b');
    for (const z of [-0.9, 0.05]) p.add(box(1.05, 0.05, 0.28, 0, 0.78, z), WOOD);
    p.add(box(0.26, 0.34, 0.2, 0, 0.95, -1.62), BLACK);
    p.add(box(0.1, 0.55, 0.1, 0, 0.42, -1.66), STEEL);
  }),
  // A heap of cleared snow with the shovel left standing in it.
  shovel: make(1.3, (p) => {
    p.add(new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 0.85), '#f3f7fd');
    p.add(new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0.5, 0, 0.3), '#e6edf8');
    p.add(pole([0.05, 0.25, 0], [0.22, 1.25, -0.06], 0.02), WOOD);
    p.add(box(0.2, 0.05, 0.05, 0.22, 1.24, -0.06), BLACK);
    p.add(box(0.4, 0.36, 0.04, 0.04, 0.18, 0.02), BLUE);
  }),
  // A dumpster behind a board fence, one lid up, with moving boxes left beside it. It opens towards +z.
  dumpster: make(1.5, (p) => {
    const body = new THREE.BoxGeometry(1.7, 0.85, 1, 1, 1, 1), at = body.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getY(i) < 0 && at.getZ(i) > 0) at.setZ(i, 0.3);
    p.add(body.translate(0, 0.58, 0), '#3f7a56');
    for (const y of [0.45, 0.78]) p.add(box(1.76, 0.06, 0.9, 0, y, -0.06), '#356849');
    for (const x of [-0.93, 0.93]) p.add(box(0.16, 0.14, 0.7, x, 0.6, 0), '#356849');
    for (const x of [-0.65, 0.65]) for (const z of [-0.35, 0.2]) p.add(box(0.12, 0.16, 0.12, x, 0, z), BLACK);
    p.add(new THREE.BoxGeometry(0.82, 0.05, 1.02).translate(-0.42, 1.03, 0), BLACK);
    p.add(new THREE.BoxGeometry(0.82, 0.05, 1.02).translate(0, 0, 0.51).rotateX(-1.25).translate(0.42, 1.03, -0.5), BLACK);
    p.add(ball(0.24, 0.3, 1.02, 0.05, 6), '#f0ead9'); p.add(ball(0.2, 0.62, 1, -0.12, 6), '#55585f');
    for (let i = 0; i < 9; i++) p.add(box(0.27, 1.25 + (i % 3) * 0.02, 0.05, (i - 4) * 0.28, 0, -0.78), i % 2 ? WOOD : '#a87a50');
    for (const x of [-1.25, 1.25]) for (let i = 0; i < 4; i++) p.add(box(0.05, 1.25 + (i % 3) * 0.02, 0.27, x, 0, -0.64 + i * 0.28), i % 2 ? WOOD : '#a87a50');
    p.add(new THREE.BoxGeometry(0.42, 0.36, 0.36).rotateY(0.3).translate(-0.85, 0.18, 0.75), '#c79a62');
    p.add(new THREE.BoxGeometry(0.3, 0.26, 0.28).rotateY(-0.4).translate(-0.82, 0.49, 0.75), '#d3a972');
  }),
  // A bank of little locked mailboxes on a post, with two parcel doors at the bottom.
  mailboxes: make(1.5, (p) => {
    for (const x of [-0.34, 0.34]) p.add(box(0.1, 0.55, 0.1, x, 0, 0), '#6c7277');
    p.add(box(1.1, 0.95, 0.4, 0, 0.5, 0), '#b9a98a');
    p.add(box(1.2, 0.07, 0.52, 0, 1.45, 0), '#8f8168');
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      const x = (c - 1.5) * 0.26, y = 0.78 + r * 0.16;
      p.add(box(0.235, 0.135, 0.02, x, y, 0.2), '#d5c8ab'); p.add(box(0.03, 0.03, 0.015, x + 0.07, y + 0.05, 0.215), '#6c7277');
    }
    for (const x of [-0.26, 0.26]) { p.add(box(0.49, 0.2, 0.02, x, 0.55, 0.2), '#d5c8ab'); p.add(box(0.035, 0.035, 0.015, x + 0.18, 0.63, 0.215), '#6c7277'); }
  }),
  // A rack of hoops with three students' bikes in it, one missing its front wheel.
  bikerack: make(1, (p) => {
    for (const x of [-0.9, -0.3, 0.3, 0.9]) p.add(new THREE.TorusGeometry(0.3, 0.03, 5, 10, Math.PI).rotateY(Math.PI / 2).scale(1, 1.7, 1).translate(x, 0.02, 0), STEEL);
    p.add(box(2.1, 0.05, 0.08, 0, 0, -0.3), STEEL); p.add(box(2.1, 0.05, 0.08, 0, 0, 0.3), STEEL);
    const bikes: [number, string, boolean][] = [[-0.75, RED, true], [0.12, BLUE, false], [0.75, '#3f8f6a', true]];
    for (const [x, colour, whole] of bikes) {
      for (const z of whole ? [-0.48, 0.48] : [-0.48]) p.add(new THREE.TorusGeometry(0.31, 0.028, 4, 11).rotateY(Math.PI / 2).translate(x, 0.33, z), BLACK);
      for (const [a, b] of [[[0.33, -0.48], [0.75, -0.2]], [[0.33, -0.48], [0.33, 0]], [[0.33, 0], [0.8, -0.2]], [[0.33, 0], [0.76, 0.33]], [[0.74, -0.18], [0.78, 0.33]], [[0.33, 0.48], [0.92, 0.28]]]) {
        p.add(pole([x, a[0], a[1]], [x, b[0], b[1]], 0.024), colour);
      }
      p.add(box(0.1, 0.05, 0.24, x, 0.82, -0.24), BLACK);
      p.add(box(0.46, 0.03, 0.03, x, 0.93, 0.28), BLACK);
    }
  }),
  // A post with bags for dog walkers, and its bin.
  dogbags: make(1.3, (p) => {
    p.add(pole([0, 0, 0], [0, 1.3, 0], 0.035), '#4a6a4e');
    p.add(box(0.26, 0.3, 0.1, 0, 0.95, 0.06), GREEN); p.add(box(0.14, 0.05, 0.02, 0, 0.98, 0.115), BLACK);
    p.add(ball(0.04, 0, 1.14, 0.115, 5), WHITE);
    p.add(tube(0.17, 0.15, 0.42, 0, 0.2, 0.2, 8), '#4a6a4e'); p.add(tube(0.19, 0.19, 0.04, 0, 0.62, 0.2, 8), BLACK);
  }),
  // The old couch that's ended up on the lawn, with a cushion, a blanket over its back and a cooler for a table.
  couch: make(1, (p) => {
    const cloth = '#8a6f9e', dark = '#75598a';
    p.add(box(1.75, 0.3, 0.72, 0, 0.1, 0), dark);
    for (const x of [-0.4, 0.4]) p.add(new THREE.BoxGeometry(0.77, 0.17, 0.66).rotateX(-0.04).translate(x, 0.47, 0.05), cloth);
    p.add(new THREE.BoxGeometry(1.75, 0.58, 0.2).rotateX(-0.14).translate(0, 0.66, -0.34), cloth);
    for (const x of [-0.95, 0.95]) { p.add(box(0.2, 0.55, 0.78, x, 0.08, 0), dark); p.add(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 7).rotateX(Math.PI / 2).translate(x, 0.64, 0), cloth); }
    for (const x of [-0.8, 0.8]) for (const z of [-0.28, 0.28]) p.add(box(0.07, 0.1, 0.07, x, 0, z), DARK_WOOD);
    p.add(new THREE.BoxGeometry(0.34, 0.34, 0.12).rotateZ(0.3).rotateX(-0.35).translate(-0.58, 0.72, -0.1), YELLOW);
    p.add(new THREE.BoxGeometry(0.5, 0.44, 0.26).rotateX(-0.14).translate(0.45, 0.78, -0.35), CRIMSON);
    p.add(box(0.5, 0.3, 0.32, 0.3, 0, 0.95), BLUE); p.add(box(0.53, 0.07, 0.35, 0.3, 0.3, 0.95), WHITE);
    p.add(tube(0.05, 0.035, 0.11, 0.2, 0.37, 0.95, 7), RED); p.add(tube(0.05, 0.035, 0.11, 0.42, 0.37, 0.9, 7), RED);
  }),
  // Two cornhole boards facing each other, with the bags where they fell.
  cornhole: make(0.5, (p) => {
    for (const way of [-1, 1]) {
      const turned = (g: THREE.BufferGeometry) => g.rotateX(0.24).translate(0, 0.2, 0).rotateY(way > 0 ? Math.PI : 0).translate(0, 0, way * 1.75);
      p.add(turned(new THREE.BoxGeometry(0.62, 0.07, 1.15)), WHITE);
      p.add(turned(new THREE.BoxGeometry(0.5, 0.075, 1.03)), way > 0 ? CRIMSON : '#7d8186');
      p.add(turned(new THREE.CylinderGeometry(0.1, 0.1, 0.085, 9).translate(0, 0, -0.34)), BLACK);
      for (const x of [-0.24, 0.24]) p.add(box(0.06, 0.3, 0.06, x, 0, way * 2.2), DARK_WOOD);
    }
    for (const [x, z, c] of [[0.1, 1.7, BLUE], [-0.3, 1.2, BLUE], [0.45, -1.2, RED], [0.2, -0.95, RED], [-0.12, -1.75, RED], [0.5, 1.95, BLUE]] as [number, number, string][]) {
      p.add(new THREE.BoxGeometry(0.16, 0.06, 0.16).rotateY(x * 7).translate(x, Math.abs(z) > 1.5 && Math.abs(x) < 0.3 ? 0.29 : 0.04, z), c);
    }
  }),
  // A striped hammock on its own stand, with a book left in it.
  hammock: make(1.2, (p) => {
    p.add(box(0.09, 0.09, 2.3, 0, 0.05, 0), DARK_WOOD);
    for (const way of [-1, 1]) { p.add(box(0.85, 0.08, 0.1, 0, 0, way * 0.85), DARK_WOOD); p.add(pole([0, 0.08, way * 0.95], [0, 1.12, way * 1.42], 0.05), WOOD); p.add(pole([0, 1.08, way * 1.4], [0, 0.78, way * 1], 0.012), WHITE); }
    const sag = (t: number) => 0.34 + 0.44 * t * t;
    for (let i = 0; i < 8; i++) {
      const a = (i - 4) / 4, b = (i - 3) / 4, tilt = Math.atan2(sag(b) - sag(a), 0.25);
      const wide = 0.84 - 0.3 * ((a + b) / 2) ** 4;
      p.add(new THREE.BoxGeometry(wide, 0.04, 0.27).rotateX(-tilt).translate(0, (sag(a) + sag(b)) / 2, (a + b) / 2), i % 2 ? '#f0e3c2' : '#3f93a0');
    }
    p.add(new THREE.BoxGeometry(0.2, 0.05, 0.27).rotateY(0.4).translate(0.1, 0.4, 0.15), RED);
  }),
  // A volleyball net on two guyed poles, and the ball.
  volleyball: make(2.3, (p) => {
    for (const way of [-1, 1]) { p.add(pole([way * 2.3, 0, 0], [way * 2.3, 2.1, 0], 0.045), YELLOW); for (const z of [-0.7, 0.7]) p.add(pole([way * 2.3, 2, 0], [way * 2.75, 0, z], 0.01), WHITE); }
    for (const y of [1.25, 2.02]) p.add(box(4.6, 0.06, 0.02, 0, y, 0), WHITE);
    for (let i = 1; i < 23; i++) p.add(box(0.014, 0.75, 0.01, -2.3 + i * 0.2, 1.28, 0), BLACK);
    for (let i = 1; i < 4; i++) p.add(box(4.6, 0.014, 0.01, 0, 1.28 + i * 0.19, 0), BLACK);
    p.add(ball(0.14, 0.9, 0.14, 1.3, 8), WHITE); p.add(new THREE.TorusGeometry(0.138, 0.014, 4, 12).rotateY(0.6).translate(0.9, 0.14, 1.3), BLUE);
  }),
};
