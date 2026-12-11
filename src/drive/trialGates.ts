import * as THREE from 'three';
import type { Course } from './timeTrial';

/** Gate posts are this tall (metres), with the banner across their tops. */
const POST_HEIGHT = 5.5;
const BANNER_HEIGHT = 0.9;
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
 * The gates of a timed run, drawn across the road: two posts and a banner each. The one to drive
 * through next glows yellow; the ones after are faint; the ones passed are gone. The finish has a
 * chequered banner.
 */
export class TrialGates {
  readonly group = new THREE.Group();
  private readonly gates: { group: THREE.Group; materials: THREE.MeshBasicMaterial[] }[] = [];

  constructor(course: Course, groundAt: (x: number, z: number) => number) {
    this.group.name = 'trial-gates';
    const post = new THREE.CylinderGeometry(0.22, 0.22, POST_HEIGHT, 8).translate(0, POST_HEIGHT / 2, 0);
    const flag = chequered();
    course.gates.forEach((gate, i) => {
      const finish = i === course.gates.length - 1;
      const across = { x: gate.dz, z: -gate.dx };
      const group = new THREE.Group();
      const postMaterial = new THREE.MeshBasicMaterial({ color: LATER, transparent: true });
      const bannerMaterial = new THREE.MeshBasicMaterial({ color: LATER, transparent: true, map: finish ? flag : null, side: THREE.DoubleSide });
      const tops: number[] = [];
      for (const side of [-1, 1]) {
        const x = gate.x + across.x * gate.half * side, z = gate.z + across.z * gate.half * side;
        const y = groundAt(x, z);
        const mesh = new THREE.Mesh(post, postMaterial);
        mesh.position.set(x, y, z);
        group.add(mesh);
        tops.push(y + POST_HEIGHT);
      }
      // The banner spans the posts' tops, level at the lower of the two.
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(gate.half * 2, BANNER_HEIGHT), bannerMaterial);
      banner.position.set(gate.x, Math.min(...tops) - BANNER_HEIGHT / 2, gate.z);
      banner.rotation.y = Math.atan2(gate.dx, gate.dz);
      group.add(banner);
      group.renderOrder = 2;
      this.group.add(group);
      this.gates.push({ group, materials: [postMaterial, bannerMaterial] });
    });
  }

  /**
   * Shows which gate is next (`next`, or none at all once finished). The finish shows only once
   * it's next: it's on the start line, right over the car as it waits.
   */
  show(next: number | null): void {
    const finish = this.gates.length - 1;
    this.gates.forEach(({ group, materials }, i) => {
      group.visible = next !== null && i >= next && (i < finish || next === finish);
      const isNext = i === next;
      for (const material of materials) {
        // The finish banner keeps its black and white squares; it just brightens.
        if (material.map) material.color.copy(LATER);
        else material.color.copy(isNext ? NEXT : LATER);
        material.opacity = isNext ? 1 : 0.3;
      }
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
