import * as THREE from 'three';
import { CURB_HEIGHT, CURB_WIDTH, curbMaterial } from './curbs';
import { SLAB, slabMaterial } from './neighbourhoodSidewalks';
import { ConcreteSweep } from './paintedConcrete';

/**
 * The small gaps between streets at crossings. A lane that slips off to the side of a junction, or
 * a loop at the end of a street, leaves a small space between the streets' edges, and the map
 * filled each with a scrap of lawn and a stub of curb. Every one of them up to about 40 m² was
 * looked at in an aerial photo: most are simply road, some hold a raised concrete island where
 * people wait to cross, and a few are real planted islands (left as they are). The test for this
 * file looks through the whole town for gaps nobody has checked. See docs/decisions/0211-tidy-crossings.md.
 */

/** A gap that's really road: a round patch of asphalt (metres), laid just under the streets round it. */
export interface PavedGap { x: number; z: number; r: number; kind: 'minor' | 'service' }

export const PAVED_GAPS: readonly PavedGap[] = [
  // East Main and Spring Street, round the island there.
  { x: 75.6, z: 173.7, r: 3.7, kind: 'minor' },
  // Main and Grand Avenue, round the big one there.
  { x: -351.9, z: 131.5, r: 8.5, kind: 'minor' },
  // Main and Paradise Street, only an outline in white paint.
  { x: -20.2, z: 168.5, r: 1.2, kind: 'minor' },
  // Northwood Drive and North Fairway Road, at the roundabout.
  { x: 2049.4, z: -1268, r: 3.1, kind: 'minor' },
  { x: 2046.6, z: -1229, r: 1.1, kind: 'minor' },
  // The turning loops on High Street, at the end of a lane off Stadium Way, and by the playing fields.
  { x: -354.1, z: 184, r: 2.8, kind: 'minor' },
  { x: 872.7, z: -725.7, r: 3.7, kind: 'minor' },
  { x: 1071.6, z: 589.5, r: 4.5, kind: 'minor' },
  // The loop at the back of a lot off Stadium Way, round the island in it.
  { x: 662.9, z: -887.5, r: 3, kind: 'service' },
  // Between Johnson Road and the lot beside it.
  { x: 998.9, z: 1362.1, r: 5.6, kind: 'service' },
  // Where lanes through parking lots cross.
  { x: 749.7, z: 2090.6, r: 1.4, kind: 'service' },
  { x: 1938.5, z: -743.8, r: 2.1, kind: 'service' },
];

/** A raised concrete island: its outline (x, z pairs, clockwise from above), traced from aerial photos. */
export interface CrossingIsland { p: readonly number[]; brick?: true }

export const CROSSING_ISLANDS: readonly CrossingIsland[] = [
  // East Main and Spring Street (its east corner drawn in a little, out of the way of the traffic).
  { p: [73.4, 175.2, 75.3, 174.1, 75.6, 173.3, 77.7, 173.1, 79, 173.7, 79.3, 174.6, 79, 177, 78.3, 179.3] },
  // Main and Grand Avenue.
  { p: [-353.8, 132.3, -352.6, 132.8, -351.7, 134, -350.5, 137.1, -350.3, 139.3, -352.3, 139.9, -355.2, 140, -359.3, 140, -360, 138.6, -358.3, 136.2, -355.2, 134.8] },
  // The loop off Stadium Way: round.
  { p: Array.from({ length: 32 }, (_, i) => (i % 2 ? -887 : 662.5) + 2.6 * (i % 2 ? Math.sin : Math.cos)((Math.floor(i / 2) / 16) * Math.PI * 2)) },
  // Northwood Drive, at the roundabout: brick-red.
  { p: [2049.6, -1279.8, 2050.2, -1279.4, 2050.4, -1278.6, 2050.5, -1268.3, 2050, -1262.1, 2045.6, -1262.4, 2047.9, -1270.6, 2048.9, -1277.6], brick: true },
];

/** Whether a gap's patch covers (x, z), so no curb belongs there. */
export function inPavedGap(x: number, z: number): boolean {
  return PAVED_GAPS.some((g) => Math.hypot(x - g.x, z - g.z) < g.r);
}

/** The top of an island is this much lower than its curb's (metres), so the curb shows as a rim. */
const RIM = 0.015;
/** Concrete, and the brick-red of a few of them (over the sidewalks' pale slabs). */
const PLAIN = new THREE.Color('#ffffff'), BRICK = new THREE.Color('#d99a86');

/**
 * The islands' shapes: a curb round each, and a flat top a hair below it.
 *
 * @param streetTop the top of the drawn street at a point
 */
export function islandShapes(islands: readonly CrossingIsland[], streetTop: (x: number, z: number) => number): { curbs: ConcreteSweep; top: THREE.BufferGeometry } {
  const curbs = new ConcreteSweep();
  const positions: number[] = [], uvs: number[] = [], colours: number[] = [], indices: number[] = [];
  for (const { p, brick } of islands) {
    const outer = corners(p), inner = inset(outer, CURB_WIDTH);
    const sections = outer.map((o, i) => {
      const n = inner[i], street = streetTop(o.x, o.y), top = street + CURB_HEIGHT;
      return [[o.x, street - 0.05, o.y], [o.x, top, o.y], [n.x, top, n.y], [n.x, street, n.y]];
    });
    // (Round to the start again.)
    curbs.add([...sections, sections[0]], { front: 0.05, back: 0 });
    const start = positions.length / 3, colour = brick ? BRICK : PLAIN;
    for (const n of inner) {
      positions.push(n.x, streetTop(n.x, n.y) + CURB_HEIGHT - RIM, n.y);
      uvs.push(n.x / SLAB, n.y / SLAB);
      colours.push(colour.r, colour.g, colour.b);
    }
    // (Triangles come out facing down for a clockwise outline: turned over.)
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(inner, [])) indices.push(start + a, start + c, start + b);
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  top.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  top.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  top.setIndex(indices);
  top.computeVertexNormals();
  return { curbs, top };
}

/** The islands in concrete slabs, ready to add to the scene. */
export function buildCrossingIslands(islands: readonly CrossingIsland[], streetTop: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Group {
  const { curbs, top } = islandShapes(islands, streetTop);
  const material = slabMaterial(maxAnisotropy);
  material.vertexColors = true;
  const tops = new THREE.Mesh(top, material);
  tops.name = 'crossing-island-tops';
  const group = new THREE.Group();
  group.name = 'crossing-islands';
  group.add(curbs.build(curbMaterial(), 'crossing-island-curbs'), tops);
  return group;
}

/** An outline's corners (y here is z on the map). */
function corners(p: readonly number[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}

/** The outline moved `by` metres in from every side. */
function inset(outline: readonly THREE.Vector2[], by: number): THREE.Vector2[] {
  const n = outline.length;
  return outline.map((at, i) => {
    const before = at.clone().sub(outline[(i + n - 1) % n]).normalize(), after = outline[(i + 1) % n].clone().sub(at).normalize();
    // Clockwise from above (x east, z south), the inside is to the right.
    const inward = new THREE.Vector2(-before.y - after.y, before.x + after.x).normalize();
    // (Further at a sharp corner, so the curb keeps its width, within reason.)
    return at.clone().addScaledVector(inward, by / Math.max(0.4, inward.dot(new THREE.Vector2(-after.y, after.x))));
  });
}
