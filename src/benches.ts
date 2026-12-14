import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { box } from './vehicleKit';
import { paintedFinish } from './storybook';
import { UNDER_WALL, type SidewalkPoint } from './downtownSidewalks';

/**
 * Downtown's benches. Photos of the rebuilt Main Street show dark benches standing against the
 * shopfronts, facing the street. The aerial photo can't show where each one is, so they're spaced
 * evenly along both sidewalks, wherever a shop's wall is behind them. See
 * docs/decisions/0040-downtown-benches.md.
 */

/** About one every this many metres along each stretch of sidewalk. */
export const BENCH_SPACING = 30;
/** How far the middle of a bench stands out from the shop wall behind it (metres). */
export const BENCH_FROM_WALL = 0.55;
/** How long a bench is, end to end (metres). */
export const BENCH_LENGTH = 1.8;
/** Keep this far back from either end of a stretch, where it meets a crossing street (metres). */
export const CLEAR_OF_ENDS = 6;
/** Keep at least this far from a street tree or a lamp post (metres). */
export const CLEAR_OF_THINGS = 2.5;
/** Only where the sidewalk is at least this wide, so people can still walk past (metres). */
export const NARROWEST = 3.2;

/** Where a bench stands, and which way it faces: `heading` turns its seat (on its +z side) towards the street. */
export interface BenchPlace {
  x: number;
  z: number;
  heading: number;
}

/** How far along the stretch a bench may move from its even spacing to find a good spot (metres), nearest first. */
const NUDGES = [0, -2, 2, -4, 4, -6, 6, -8, 8];

/**
 * Where each bench stands: along each stretch of downtown Main's sidewalk, about every
 * `BENCH_SPACING` metres, its back to a shop's wall, clear of the street trees and lamp posts.
 */
export function benchPlaces(
  stretches: readonly SidewalkPoint[][],
  trees: readonly { x: number; z: number }[],
  lamps: readonly { x: number; z: number }[],
): BenchPlace[] {
  const things = [...trees, ...lamps];
  const places: BenchPlace[] = [];
  for (const stretch of stretches) {
    const length = stretch[stretch.length - 1].along;
    const count = Math.floor((length - 2 * CLEAR_OF_ENDS) / BENCH_SPACING) + 1;
    if (count < 1) continue;
    // Spread evenly, centred on the stretch.
    const first = (length - (count - 1) * BENCH_SPACING) / 2;
    for (let k = 0; k < count; k++) {
      for (const nudge of NUDGES) {
        const along = first + k * BENCH_SPACING + nudge;
        if (along < CLEAR_OF_ENDS || along > length - CLEAR_OF_ENDS) continue;
        // A shop's wall behind the whole bench, and room to walk past it.
        const under = stretch.filter((p) => Math.abs(p.along - along) <= BENCH_LENGTH / 2 + 0.5);
        if (!under.length || !under.every((p) => p.shop && p.width >= NARROWEST)) continue;
        const place = againstWall(nearest(stretch, along));
        if (things.some((t) => Math.hypot(t.x - place.x, t.z - place.z) < CLEAR_OF_THINGS)) continue;
        places.push(place);
        break;
      }
    }
  }
  return places;
}

function nearest(stretch: readonly SidewalkPoint[], along: number): SidewalkPoint {
  return stretch.reduce((best, p) => (Math.abs(p.along - along) < Math.abs(best.along - along) ? p : best));
}

/** A bench's spot at this point of the sidewalk: just out from the shop wall, facing the street. */
function againstWall(p: SidewalkPoint): BenchPlace {
  const nx = (p.outer[0] - p.curb[0]) / p.width, nz = (p.outer[1] - p.curb[1]) / p.width;
  const out = p.width - UNDER_WALL - BENCH_FROM_WALL;
  return { x: p.curb[0] + nx * out, z: p.curb[1] + nz * out, heading: Math.atan2(-nx, -nz) };
}

const IRON = '#26282d';
const WOOD = ['#5e3d27', '#52341f'];
/** How tall a bench is, for its painted light. */
const TALL = 0.9;

/**
 * A bench: two black iron ends, each with a foot, legs, an arm rest and a back post leaning
 * back a little, and dark wooden slats for the seat and the back. Its seat faces +z.
 */
export function benchShape(): THREE.BufferGeometry {
  const part = new Part();
  const end = BENCH_LENGTH / 2 - 0.05;
  const lean = 0.18;
  for (const x of [-end, end]) {
    // A flat foot along the ground, front and back legs, and the rail the seat rests on.
    part.add(box(0.09, 0.04, 0.6, x, 0, -0.02), IRON);
    part.add(box(0.07, 0.42, 0.07, x, 0.02, 0.22), IRON);
    part.add(box(0.07, 0.42, 0.07, x, 0.02, -0.2), IRON);
    part.add(box(0.07, 0.05, 0.5, x, 0.38, 0.01), IRON);
    // The back post, leaning back, up to the top of the back.
    part.add(box(0.07, 0.48, 0.06, 0, 0, 0).rotateX(-lean).translate(x, 0.42, -0.22), IRON);
    // The arm rest, on a short post at the front, with a rounded end.
    part.add(box(0.05, 0.22, 0.05, x, 0.42, 0.22), IRON);
    part.add(box(0.08, 0.05, 0.48, x, 0.64, 0.01), IRON);
    part.add(new THREE.SphereGeometry(0.045, 6, 4).translate(x, 0.665, 0.26), IRON);
  }
  // A brace under the middle of the seat.
  part.add(box(BENCH_LENGTH - 0.1, 0.04, 0.04, 0, 0.16, -0.02), IRON);
  // The seat: four slats, a little apart.
  const slat = BENCH_LENGTH - 0.16;
  [0.19, 0.075, -0.04, -0.155].forEach((z, k) => part.add(box(slat, 0.045, 0.1, 0, 0.43, z), WOOD[k % 2]));
  // The back: three slats on the leaning posts.
  [0.55, 0.68, 0.81].forEach((y, k) => {
    const back = -0.22 - Math.tan(lean) * (y - 0.42) - 0.04;
    part.add(box(slat, 0.1, 0.035, 0, 0, 0).rotateX(-lean).translate(0, y, back), WOOD[(k + 1) % 2]);
  });
  return part.finish(TALL);
}

/** Every bench, as one instanced mesh, standing on the sidewalk paving. */
export function buildBenches(places: readonly BenchPlace[], groundAt: (x: number, z: number) => number): THREE.InstancedMesh {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const mesh = new THREE.InstancedMesh(benchShape(), material, places.length);
  places.forEach(({ x, z, heading }, i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(
      // The sidewalk paving floats a hair over the ground.
      new THREE.Vector3(x, groundAt(x, z) + 0.015, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
      new THREE.Vector3(1, 1, 1),
    ));
  });
  mesh.name = 'downtown-benches';
  return mesh;
}
