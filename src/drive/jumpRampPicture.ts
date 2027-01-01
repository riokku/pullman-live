import * as THREE from 'three';
import { Parts, box, tube } from '../gameDayKit';
import { seededRandom } from '../random';
import { RAMP, RAMPS, rise, type JumpRamp } from './jumpRamps';

/** How far off the ramps are drawn (metres). */
const SEEN_WITHIN = 450;
const HAY = ['#dcb45a', '#d3a748', '#e4c06c', '#c99c42'], PLANK = ['#a9764a', '#9a6a41', '#b58254'];
const PLANKS = 16;

/** The hay-bale jumps of free drive: planks on a stack of bales, with a red flag at each top corner. */
export class JumpRampPicture {
  readonly group = new THREE.Group();

  /** `groundAt` is the height a car drives at. */
  constructor(groundAt: (x: number, z: number) => number) {
    this.group.name = 'jump-ramps';
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    for (const ramp of RAMPS) {
      const mesh = new THREE.Mesh(rampShape(ramp, groundAt), paint);
      mesh.position.set(ramp.x, groundAt(ramp.x, ramp.z), ramp.z);
      mesh.rotation.y = ramp.heading;
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  /** Shows the ones near (x, z). */
  update(x: number, z: number): void {
    for (const ramp of this.group.children) ramp.visible = Math.hypot(ramp.position.x - x, ramp.position.z - z) < SEEN_WITHIN;
  }
}

/** One ramp, its planks laid exactly where the car drives, so it follows the slope of the ground it's on. */
function rampShape(ramp: JumpRamp, groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const fx = Math.sin(ramp.heading), fz = Math.cos(ramp.heading), from = groundAt(ramp.x, ramp.z);
  const ground = (along: number, side = 0) => groundAt(ramp.x + fx * along + fz * side, ramp.z + fz * along - fx * side) - from;
  const random = seededRandom(ramp.id.length * 31 + Math.round(ramp.x)), pick = (from: string[]) => from[Math.floor(random() * from.length)];
  const parts = new Parts(), { long, wide, high } = RAMP;
  // Planks across it, each from one height to the next.
  const each = long / PLANKS;
  for (let i = 0; i < PLANKS; i++) {
    const low = ground(i * each) + rise(i * each), top = ground((i + 1) * each) + rise((i + 1) * each), tilt = Math.atan2(top - low, each);
    parts.own(new THREE.BoxGeometry(wide + 0.1 + random() * 0.25, 0.09, each - 0.03).rotateX(-tilt).translate((random() - 0.5) * 0.12, (low + top) / 2 - 0.02, (i + 0.5) * each), pick(PLANK));
  }
  // Bales under them: as many courses as fit, standing on the ground at the sides.
  const BALE = { long: 1.25, high: 0.5, deep: 0.95 };
  for (let along = long - BALE.deep / 2; along > 1.6; along -= BALE.deep) {
    const room = rise(along - BALE.deep / 2) - 0.07, courses = Math.max(1, Math.ceil(room / BALE.high)), tall = room / courses;
    for (let course = 0; course < courses; course++) {
      for (let i = 0; i < 4; i++) {
        const side = (i - 1.5) * (wide / 4), stand = ground(along, side);
        const bottom = course === 0 ? -0.25 : course * tall, top = (course + 1) * tall;
        parts.own(box(BALE.long - 0.04 - random() * 0.05, top - bottom - 0.02, BALE.deep - 0.03 - random() * 0.05, side, Math.min(stand, ground(along)) + (bottom + top) / 2, along), pick(HAY));
        // Two lengths of twine round each bale you can see the end of.
        if (along > long - BALE.deep && course < courses) {
          for (const t of [-0.3, 0.3]) parts.own(box(0.035, top - Math.max(0, bottom) - 0.04, 0.03, side + t, Math.min(stand, ground(along)) + (Math.max(0, bottom) + top) / 2, along + BALE.deep / 2), '#b8452f');
        }
      }
    }
  }
  // White edges, to line yourself up by, and a flag at each top corner.
  for (const way of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.1) * long / 4, b = (i + 0.9) * long / 4, low = ground(a) + rise(a), top = ground(b) + rise(b);
      parts.own(new THREE.BoxGeometry(0.22, 0.05, b - a).rotateX(-Math.atan2(top - low, b - a)).translate(way * (wide / 2 - 0.2), (low + top) / 2 + 0.05, (a + b) / 2), i % 2 ? '#f4efe2' : '#c8402f');
    }
    const foot = ground(long, way * wide / 2), x = way * (wide / 2 + 0.25);
    parts.own(tube(0.045, 0.055, high + 2.4, 6, x, foot + (high + 2.2) / 2, long - 0.3), '#f4efe2');
    const flag = new THREE.BufferGeometry(), y = foot + high + 2.25;
    const corners = [x, y, long - 0.3, x, y - 0.75, long - 0.3, x + way * 1.15, y - 0.38, long - 0.45];
    flag.setAttribute('position', new THREE.Float32BufferAttribute([...corners, ...corners.slice(0, 3), ...corners.slice(6), ...corners.slice(3, 6)], 3));
    flag.setAttribute('uv', new THREE.Float32BufferAttribute(new Array<number>(12).fill(0), 2));
    flag.setIndex([0, 1, 2, 3, 4, 5]);
    flag.computeVertexNormals();
    parts.own(flag, '#c8402f');
  }
  return parts.done();
}
