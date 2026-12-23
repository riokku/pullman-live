import * as THREE from 'three';
import type { MapBarrier, MapData } from './data';
import { Sweep } from './extrude';
import { directionAt } from './lines';
import { ConcreteSweep, paintedConcrete } from './paintedConcrete';
import { PALETTE } from './palette';
import { densify } from './ribbons';
import type { Terrain } from './terrain';
import { paintedFinish } from './storybook';

/**
 * The walls, fences and hedges OpenStreetMap lists in Pullman: chain-link fences
 * round sports fields and yards (galvanised posts and a see-through mesh),
 * concrete retaining walls and a hedge. 1 unit = 1 m.
 */

/** How tall and thick each kind is, unless the map gives a height (metres). */
const SIZES: Record<MapBarrier['k'], { height: number; thickness: number }> = {
  chain: { height: 1.8, thickness: 0.05 },
  fence: { height: 1.5, thickness: 0.08 },
  wall: { height: 1.5, thickness: 0.3 },
  retaining: { height: 1.2, thickness: 0.4 },
  hedge: { height: 1.4, thickness: 1 },
};
/** Chain-link fence posts stand about this far apart (metres). */
const POST_EVERY = 3;
const POST_SIZE = 0.07;
/** Solid walls reach this far into the ground (metres). */
const WALL_SINK = 0.15;
/** Concrete walls are cast in lengths this long, with a joint between (metres). */
const WALL_LENGTH = 3.6;
/** The kinds made of concrete. */
const isConcrete = (kind: MapBarrier['k']) => kind === 'wall' || kind === 'retaining';

/** The cross-section of a solid wall `height` tall and `thickness` thick, standing on the ground at a point. */
function wallSection(x: number, z: number, nx: number, nz: number, ground: number, height: number, thickness: number, sink = WALL_SINK): number[][] {
  const t = thickness / 2;
  const base = ground - sink;
  return [
    [x - nx * t, base, z - nz * t], [x - nx * t, ground + height, z - nz * t],
    [x + nx * t, ground + height, z + nz * t], [x + nx * t, base, z + nz * t],
  ];
}

/** Walls, fences and hedges, as one group: solid ones, chain-link posts and rails, and the see-through mesh. */
export function buildWalls(map: Pick<MapData, 'barriers'>, terrain: Terrain): THREE.Group {
  const solids = new Map<MapBarrier['k'], Sweep>();
  const concrete = new Map<MapBarrier['k'], ConcreteSweep>();
  const rails = new Sweep();
  const caps = new Sweep();
  const mesh = new Sweep();
  const posts: THREE.Matrix4[] = [];
  for (const barrier of map.barriers ?? []) {
    const { thickness } = SIZES[barrier.k];
    const height = barrier.h ?? SIZES[barrier.k].height;
    const line = densify(barrier.p, barrier.k === 'chain' ? POST_EVERY : terrain.step / 2);
    const n = line.length / 2;
    const ground = (i: number) => terrain.heightAt(line[i * 2], line[i * 2 + 1]);
    if (barrier.k === 'chain') {
      const rail: number[][][] = [], panel: number[][][] = [], cap: number[][][] = [];
      for (let i = 0; i < n; i++) {
        const x = line[i * 2], z = line[i * 2 + 1], y = ground(i);
        const { dx, dz } = directionAt(line, i);
        posts.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.1, z), new THREE.Quaternion(), new THREE.Vector3(1, height + 0.1, 1)));
        rail.push(wallSection(x, z, -dz, dx, y + height - 0.06, 0.06, 0.05, 0));
        cap.push(wallSection(x, z, -dz, dx, y + height - 0.05, 0.12, 0.13, 0));
        panel.push([[x, y + 0.03, z], [x, y + height - 0.05, z]]);
      }
      if (barrier.cap) caps.add(cap, true);
      else rails.add(rail, true);
      mesh.add(panel);
      continue;
    }
    const sections: number[][][] = [];
    for (let i = 0; i < n; i++) {
      const { dx, dz } = directionAt(line, i);
      sections.push(wallSection(line[i * 2], line[i * 2 + 1], -dz, dx, ground(i), height, thickness));
    }
    if (isConcrete(barrier.k)) {
      let sweep = concrete.get(barrier.k);
      if (!sweep) concrete.set(barrier.k, sweep = new ConcreteSweep());
      sweep.add(sections, { front: WALL_SINK, back: WALL_SINK });
      continue;
    }
    let sweep = solids.get(barrier.k);
    if (!sweep) solids.set(barrier.k, sweep = new Sweep());
    sweep.add(sections, true);
  }

  const group = new THREE.Group();
  group.name = 'walls';
  const colour: Record<MapBarrier['k'], string> = {
    chain: PALETTE.chainLink, fence: PALETTE.fence, wall: PALETTE.wall, retaining: PALETTE.wall, hedge: PALETTE.hedge,
  };
  for (const [kind, sweep] of [...solids, ...concrete]) {
    const material = new THREE.MeshLambertMaterial({ color: colour[kind], flatShading: true, side: THREE.DoubleSide });
    paintedFinish(material);
    if (isConcrete(kind)) paintedConcrete(material, { length: WALL_LENGTH, width: SIZES[kind].thickness });
    group.add(sweep.build(material, `${kind}-walls`));
  }
  const steel = new THREE.MeshLambertMaterial({ color: PALETTE.chainLink, flatShading: true });
  if (!rails.empty) group.add(rails.build(new THREE.MeshLambertMaterial({ color: PALETTE.chainLink, flatShading: true, side: THREE.DoubleSide }), 'fence-rails'));
  if (!caps.empty) group.add(caps.build(new THREE.MeshLambertMaterial({ color: '#d9bf3a', flatShading: true, side: THREE.DoubleSide }), 'fence-caps'));
  if (posts.length) {
    const postShape = new THREE.BoxGeometry(POST_SIZE, 1, POST_SIZE).translate(0, 0.5, 0);
    const postMesh = new THREE.InstancedMesh(postShape, steel, posts.length);
    posts.forEach((m, i) => postMesh.setMatrixAt(i, m));
    postMesh.name = 'fence-posts';
    group.add(postMesh);
  }
  if (!mesh.empty) {
    // The chain-link mesh: see-through, so what's behind the fence still shows.
    group.add(mesh.build(new THREE.MeshLambertMaterial({
      color: PALETTE.chainLink, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide,
    }), 'fence-mesh'));
  }
  return group;
}
