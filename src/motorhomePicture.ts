import * as THREE from 'three';
import { merged } from './drive/scenery';
import { box, CREAM, CRIMSON, GRAY, logoPatch, painter, Parts, stampLogo, tube } from './gameDayKit';
import { MOTORHOME, SET_IN } from './motorhomes';
import type { ParkingSpace } from './parkedCars';

/** The motorhomes at the tailgates (see motorhomes.ts). Everything's drawn with x along the motorhome, its cab to +x, and z in from the lane. */
const { long, wide, high, awning } = MOTORHOME, FLOOR = 0.55, DOOR = SET_IN - wide / 2, WHEELS = [-long / 2 + 1.7, long / 2 - 0.95];
/** The trim of each in turn. */
const TRIM = [CRIMSON[0], GRAY[0], '#7a5a3c', CRIMSON[1]];

export function motorhomes(spots: readonly ParkingSpace[], groundAt: (x: number, z: number) => number): { group: THREE.Group; solid: { x: number; z: number; r: number }[] } {
  const group = new THREE.Group(), solid: { x: number; z: number; r: number }[] = [], up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  group.name = 'motorhomes';
  if (!spots.length) return { group, solid };
  const mesh = new THREE.InstancedMesh(motorhomeShape(), painter(), spots.length);
  spots.forEach((s, i) => {
    const at = (x: number, z: number) => ({ x: s.x + s.inZ * x + s.inX * z, z: s.z - s.inX * x + s.inZ * z });
    // (Level with the highest ground under it and its mat, so a slope never comes up through the mat.)
    const y = Math.max(...[[0, SET_IN], [-3, -2], [0.4, -2], [-3, -0.3], [0.4, -0.3]].map(([x, z]) => { const spot = at(x, z); return groundAt(spot.x, spot.z); }));
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(s.x, y, s.z), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(s.inX, s.inZ)), one));
    mesh.setColorAt(i, c.set(TRIM[i % TRIM.length]));
    for (let x = -long / 2 + 1; x <= long / 2 - 0.9; x += 1.4) solid.push({ ...at(x, SET_IN), r: 1.25 });
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.raycast = () => {};
  mesh.computeBoundingSphere();
  const logos = merged([logoPatch(0.95).rotateY(Math.PI).translate(-2.75, 1.5, DOOR - 0.015), logoPatch(0.95).translate(-2.0, 1.75, SET_IN + wide / 2 + 0.015)]);
  group.add(mesh, stampLogo(mesh, logos, () => CRIMSON[0]));
  return { group, solid };
}

function motorhomeShape(): THREE.BufferGeometry {
  const p = new Parts(), back = -long / 2, front = long / 2, z = SET_IN, body = long - 1.5, glass = '#2e5561', dark = '#2f3136';
  // The house, with its edges softened, the bunk over the cab, and the cab's sloping nose.
  p.own(block(body, high - FLOOR, wide, back + body / 2, FLOOR, z, 0.12), CREAM);
  p.own(block(1.35, 0.95, wide, front - 1.05, high - 1.0, z, 0.14), CREAM);
  p.own(nose(front - 1.55, 1.55, wide - 0.25, z), CREAM);
  p.own(box(0.05, 0.7, wide - 0.5, 0, 0, 0).rotateZ(0.5).translate(front - 0.72, 1.62, z), glass);
  for (const side of [-1, 1]) {
    const face = z + side * (wide / 2);
    // Trim: a broad band rising to the cab, and a thin one under it.
    p.dyed(box(body, 0.24, 0.02, back + body / 2, 1.02, face)).own(box(body, 0.06, 0.02, back + body / 2, 0.82, face), GRAY[1]);
    p.dyed(box(1.3, 0.2, 0.02, front - 1.05, high - 0.3, face));
    p.own(box(0.6, 0.45, 0.03, front - 1.15, 1.55, z + side * (wide / 2 - 0.12)), glass);
    for (const x of WHEELS) p.own(tube(0.38, 0.38, 0.24, 14, 0, 0, 0).rotateX(Math.PI / 2).translate(x, 0.38, face - side * 0.1), dark).own(tube(0.19, 0.19, 0.03, 10, 0, 0, 0).rotateX(Math.PI / 2).translate(x, 0.38, face + side * 0.03), '#c9c9c4');
    p.own(tube(0.03, 0.03, 0.5, 6, front - 0.95, 1.55, z + side * (wide / 2 + 0.12)), dark);
  }
  // Windows, the door with its step, and the kitchen's vent.
  const lane = DOOR - 0.005, wall = z + wide / 2 + 0.005;
  for (const [x, w] of [[-1.5, 0.9], [1.25, 0.8]]) p.own(box(w + 0.1, 0.68, 0.02, x, 1.95, lane), '#d8d5cc').own(box(w, 0.58, 0.03, x, 1.95, lane), glass);
  for (const [x, w] of [[-0.4, 1.1], [1.3, 0.8]]) p.own(box(w + 0.1, 0.68, 0.02, x, 1.95, wall), '#d8d5cc').own(box(w, 0.58, 0.03, x, 1.95, wall), glass);
  p.own(box(0.74, 1.85, 0.03, 0.2, FLOOR + 0.95, lane), '#e4dccb').own(box(0.34, 0.45, 0.04, 0.2, 1.98, lane), glass).own(box(0.05, 0.12, 0.05, 0.47, 1.4, lane), dark);
  p.own(box(0.7, 0.06, 0.34, 0.2, 0.3, lane - 0.2), dark);
  // On top: the air conditioner, a vent and a dish; at the back, a ladder, a spare wheel and the lights.
  p.own(block(0.95, 0.26, 0.75, -0.3, high, z, 0.06), '#e8e5dc').own(block(0.45, 0.16, 0.45, -2.1, high, z, 0.03), '#d8d5cc').own(new THREE.SphereGeometry(0.28, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(1.2, high, z + 0.4), '#d8d5cc');
  for (const dz of [-0.16, 0.16]) p.own(tube(0.02, 0.02, 2.1, 5, back - 0.1, 2.05, z + 0.7 + dz), '#b9bcc0');
  for (let i = 0; i < 6; i++) p.own(box(0.03, 0.03, 0.34, back - 0.1, 1.15 + i * 0.35, z + 0.7), '#b9bcc0');
  p.own(tube(0.36, 0.36, 0.2, 14, 0, 0, 0).rotateZ(Math.PI / 2).translate(back - 0.1, 1.25, z - 0.15), dark).dyed(tube(0.3, 0.3, 0.02, 12, 0, 0, 0).rotateZ(Math.PI / 2).translate(back - 0.21, 1.25, z - 0.15));
  for (const dz of [-0.95, 0.95]) p.own(box(0.04, 0.22, 0.12, back - 0.01, 0.95, z + dz), '#a6192e').own(box(0.05, 0.14, 0.24, front - 0.02, 0.85, z + dz * 0.85), '#f3e3b0');
  p.own(box(0.16, 0.2, wide, front - 0.02, 0.5, z), dark).own(box(0.16, 0.2, wide, back, 0.5, z), dark).own(box(0.04, 0.24, 1.0, front, 0.85, z), dark);
  // The awning: crimson and cream stripes, two poles, and a string of little lights along its edge.
  const stripes = 14, run = 4.9, left = -3.1, drop = 0.4, slope = Math.atan2(drop, awning);
  for (let i = 0; i < stripes; i++) {
    const x = left + (i + 0.5) * (run / stripes), colour = i % 2 ? CREAM : CRIMSON[0];
    p.own(box(run / stripes, 0.025, Math.hypot(awning, drop), 0, 0, 0).rotateX(-slope).translate(x, high - 0.42 - drop / 2, DOOR - awning / 2), colour);
    p.own(box(run / stripes, 0.16, 0.02, x, high - 0.5 - drop, DOOR - awning), colour);
  }
  for (const x of [left + 0.1, left + run - 0.1]) p.own(tube(0.03, 0.03, high - 0.42 - drop, 6, x, (high - 0.42 - drop) / 2, DOOR - awning + 0.06), '#d8d5cc');
  for (let i = 0; i < 15; i++) p.own(new THREE.OctahedronGeometry(0.045).translate(left + 0.15 + (i * (run - 0.3)) / 14, high - 0.66 - drop - 0.07 * Math.sin(((i % 5) / 4) * Math.PI), DOOR - awning - 0.02), ['#ffe3a0', '#f3b0a8', '#fff3d6'][i % 3]);
  // Outside: a mat, camp chairs, and a table with snacks and a slow cooker of chilli.
  p.dyed(box(3.3, 0.1, 1.7, -1.3, 0, DOOR - 1.2)).own(box(3.1, 0.124, 1.5, -1.3, 0, DOOR - 1.2), GRAY[1]).dyed(box(2.7, 0.148, 1.1, -1.3, 0, DOOR - 1.2));
  for (const [x, turn] of CHAIRS) for (const part of chair(turn)) (part.own ? p.own(part.shape.translate(x, 0, -1), part.own) : p.own(part.shape.translate(x, 0, -1), GRAY[0]));
  p.own(box(1.1, 0.05, 0.55, 1.15, 0.75, -0.35), CREAM).own(box(1.12, 0.18, 0.02, 1.15, 0.66, -0.63), CRIMSON[0]);
  for (const x of [0.7, 1.6]) p.own(box(0.05, 0.74, 0.45, x, 0.37, -0.35), '#8a6a4a');
  p.own(tube(0.17, 0.15, 0.2, 10, 0.9, 0.87, -0.33), dark).own(tube(0.15, 0.15, 0.02, 10, 0.9, 0.975, -0.33), '#a8452c').own(tube(0.17, 0.1, 0.1, 9, 1.35, 0.83, -0.35), '#5f86a3').own(tube(0.13, 0.13, 0.03, 9, 1.35, 0.885, -0.35), '#e2b04f');
  return p.done();
}

const CHAIRS = [[-2.3, -0.3], [-1.0, 0.3]] as const;
function chair(turn: number): { shape: THREE.BufferGeometry; own?: string }[] {
  const parts: { shape: THREE.BufferGeometry; own?: string }[] = [{ shape: box(0.56, 0.05, 0.5, 0, 0.42, 0.04) }, { shape: box(0.56, 0.56, 0.05, 0, 0.72, -0.25).rotateX(-0.12) }, { shape: box(0.05, 0.04, 0.46, -0.3, 0.64, 0), own: '#44474c' }, { shape: box(0.05, 0.04, 0.46, 0.3, 0.64, 0), own: '#44474c' }];
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push({ shape: box(0.035, 0.64, 0.035, a * 0.29, 0.32, b * 0.22), own: '#44474c' });
  for (const part of parts) part.shape.rotateY(Math.PI + turn);
  return parts;
}

/** A box standing on `y`, its long edges cut off by `cut`. */
function block(w: number, h: number, d: number, x: number, y: number, z: number, cut: number): THREE.BufferGeometry {
  const s = new THREE.Shape([[-d / 2 + cut, 0], [d / 2 - cut, 0], [d / 2, cut], [d / 2, h - cut], [d / 2 - cut, h], [-d / 2 + cut, h], [-d / 2, h - cut], [-d / 2, cut]].map(([a, b]) => new THREE.Vector2(a, b)));
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(x, y, z);
}

/** The cab, from `x` forward for `deep`: a sloping windscreen over a short bonnet. */
function nose(x: number, deep: number, d: number, z: number): THREE.BufferGeometry {
  const s = new THREE.Shape([[0, 0.4], [deep, 0.4], [deep, 1.1], [deep - 0.45, 1.25], [deep - 1.0, 2.1], [0, 2.1]].map(([a, b]) => new THREE.Vector2(a, b)));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(x, 0, z - d / 2);
}
