import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grainAlong, IRON, timber } from './timber';
import type { Course } from './timeTrial';

/** Gate posts are this tall (metres), with the banner across their tops. */
const POST_HEIGHT = 5.5;
const BANNER_HEIGHT = 0.9;
/** A line of light along the board's top and bottom edges. */
const EDGE = 0.14;
const NEXT = new THREE.Color('#ffd23f');
const LATER = new THREE.Color('#ffffff');

/** A chequered flag pattern for the finish line's banner. */
function chequered(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 20;
  const g = canvas.getContext('2d')!;
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      g.fillRect(i * 10, j * 10, 10, 10);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

/**
 * The gates of a timed run, drawn across the road: two timber posts with a lantern on each, and a
 * board between them. The lanterns and the board's edges glow yellow on the one to drive through
 * next; the ones after are faint; the ones passed are gone. The finish has a chequered board.
 */
export class TrialGates {
  readonly group = new THREE.Group();
  private readonly gates: { group: THREE.Group; glow: THREE.MeshBasicMaterial; materials: THREE.MeshBasicMaterial[] }[] = [];

  constructor(course: Course, groundAt: (x: number, z: number) => number) {
    this.group.name = 'trial-gates';
    const post = grainAlong(new THREE.BoxGeometry(0.42, POST_HEIGHT, 0.42).translate(0, POST_HEIGHT / 2, 0), 'y', 'x');
    const lamp = new THREE.CylinderGeometry(0.3, 0.22, 0.6, 6).translate(0, POST_HEIGHT + 0.42, 0);
    const caps = mergeGeometries([
      new THREE.CylinderGeometry(0.3, 0.3, 0.12, 6).translate(0, POST_HEIGHT + 0.06, 0),
      new THREE.ConeGeometry(0.42, 0.34, 6).translate(0, POST_HEIGHT + 0.89, 0),
    ]);
    const flag = chequered();
    course.gates.forEach((gate, i) => {
      const finish = i === course.gates.length - 1;
      const across = { x: gate.dz, z: -gate.dx };
      const group = new THREE.Group();
      const wood = timber();
      const glow = new THREE.MeshBasicMaterial({ color: LATER });
      const iron = new THREE.MeshBasicMaterial({ color: IRON });
      const materials = [wood, glow, iron];
      const tops: number[] = [];
      for (const side of [-1, 1]) {
        const x = gate.x + across.x * gate.half * side, z = gate.z + across.z * gate.half * side;
        const y = groundAt(x, z);
        for (const [shape, material] of [[post, wood], [lamp, glow], [caps, iron]] as const) {
          const mesh = new THREE.Mesh(shape, material);
          mesh.position.set(x, y, z);
          mesh.rotation.y = Math.atan2(gate.dx, gate.dz);
          group.add(mesh);
        }
        tops.push(y + POST_HEIGHT);
      }
      // The board spans the posts, level just under the lower of their tops.
      const width = gate.half * 2;
      const board = new THREE.Group();
      board.position.set(gate.x, Math.min(...tops) - BANNER_HEIGHT / 2 - 0.25, gate.z);
      board.rotation.y = Math.atan2(gate.dx, gate.dz);
      const edges = mergeGeometries([-1, 1].map((side) =>
        new THREE.BoxGeometry(width, EDGE, 0.3).translate(0, (side * (BANNER_HEIGHT + EDGE)) / 2, 0)));
      board.add(new THREE.Mesh(edges, glow));
      if (finish) {
        const squares = new THREE.MeshBasicMaterial({ map: flag, side: THREE.DoubleSide });
        board.add(new THREE.Mesh(new THREE.PlaneGeometry(width, BANNER_HEIGHT), squares));
        materials.push(squares);
      } else {
        board.add(new THREE.Mesh(grainAlong(new THREE.BoxGeometry(width, BANNER_HEIGHT, 0.24), 'x', 'y'), wood));
      }
      group.add(board);
      for (const material of materials) material.transparent = true;
      group.renderOrder = 2;
      this.group.add(group);
      this.gates.push({ group, glow, materials });
    });
  }

  /**
   * Shows which gate is next (`next`, or none at all once finished). The finish shows only once
   * it's next: it's on the start line, right over the car as it waits.
   */
  show(next: number | null): void {
    const finish = this.gates.length - 1;
    this.gates.forEach(({ group, glow, materials }, i) => {
      group.visible = next !== null && i >= next && (i < finish || next === finish);
      const isNext = i === next;
      glow.color.copy(isNext ? NEXT : LATER);
      for (const material of materials) material.opacity = isNext ? 1 : 0.3;
    });
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.MeshBasicMaterial).map?.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
