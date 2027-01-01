import * as THREE from 'three';
import { binColour, fenceGround, standingAt } from './drive/scenery';
import type { PropSpot } from './drive/smashables';
import { PANEL_LENGTH } from './drive/smashables';
import { buildStreetThing, Part } from './drive/streetKit';
import { paintedFinish } from './storybook';
import { inTileOrder } from './townTiles';
import { box } from './vehicleKit';
import { NO_SHAPE } from './wildFlowers';

/**
 * What stands at the front of the town's yards: picket fences, mailboxes, and wheelie bins out for
 * collection (decision 0295). They're the same ones, in the same places, as those you can knock over
 * in the driving game, which draws them itself while you drive.
 */
const KINDS = ['fence', 'mailbox', 'bin'] as const;

export interface YardThings { mesh: THREE.InstancedMesh; spots: PropSpot[]; /** Its shape a long way off. */ far: () => THREE.BufferGeometry }

export function buildFrontYards(props: readonly PropSpot[], groundAt: (x: number, z: number) => number): YardThings[] {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  // From far off a fence is a pale line, and a mailbox or a bin is too small to see.
  const line = new Part();
  line.add(box(0.04, 0.5, PANEL_LENGTH, 0, 0.3, 0), '#f4efe3');
  const farFence = line.finish(1.1);
  return KINDS.map((kind) => {
    const spots = inTileOrder(props.filter((p) => p.kind === kind));
    const mesh = new THREE.InstancedMesh(buildStreetThing(kind), material, spots.length);
    mesh.name = `yard-${kind}s`;
    const colour = new THREE.Color();
    spots.forEach((p, i) => {
      mesh.setMatrixAt(i, standingAt({ ...p, ...fenceGround(p, groundAt) }));
      if (kind === 'bin') mesh.setColorAt(i, colour.set(binColour(p.shade)));
    });
    return { mesh, spots, far: () => (kind === 'fence' ? farFence : NO_SHAPE) };
  });
}
