import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Ground } from './effects';
import type { Arena } from './fight';

/** How far beyond the bales it starts and ends (metres), and how many tufts. */
const FROM = 1.3, TO = 10, TUFTS = 1500, TUFTS_ON_PHONES = 600;

/** Ripe wheat still to be cut, all round a hilltop arena: they come bursting out of it. */
export function buildStandingWheat(arena: Arena, ground: Ground, phone: boolean, random: () => number): THREE.InstancedMesh {
  const many = phone ? TUFTS_ON_PHONES : TUFTS, wheat = new THREE.InstancedMesh(tuftShape(random), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), many);
  const { halfLength: l, halfWidth: w } = arena, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < many;) {
    // (Thickest by the bales, ragged at its far edge.)
    const a = (random() * 2 - 1) * (l + TO), b = (random() * 2 - 1) * (w + TO), out = Math.max(Math.abs(a) - l, Math.abs(b) - w);
    if (out < FROM || random() < ((out - FROM) / (TO - FROM)) ** 2) continue;
    const x = arena.x + a * arena.alongX - b * arena.alongZ, z = arena.z + a * arena.alongZ + b * arena.alongX, big = (phone ? 1.25 : 1) * (0.85 + random() * 0.4);
    wheat.setMatrixAt(i, m.compose(at.set(x, ground(x, z) - 0.04, z), q.setFromAxisAngle(up, random() * 7), size.set(big, big * (0.9 + random() * 0.25), big)));
    wheat.setColorAt(i, c.setScalar(0.86 + random() * 0.2));
    i++;
  }
  wheat.receiveShadow = true;
  wheat.frustumCulled = false;
  wheat.raycast = () => {};
  wheat.name = 'fight-wheat';
  return wheat;
}

/** Nine stalks fanning out a little, each with a plump nodding ear, dark at the foot and gold at the top. */
export function tuftShape(random: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], foot = new THREE.Color('#9a6f28'), stem = new THREE.Color('#e3b652'), ears = ['#f2bf4c', '#e8a93a', '#ffd97a'].map((s) => new THREE.Color(s));
  for (let i = 0; i < 9; i++) {
    const tall = 0.8 + random() * 0.35, turn = random() * 7, lean = 0.06 + random() * 0.2, x = (random() - 0.5) * 0.55, z = (random() - 0.5) * 0.55;
    const stalk = new THREE.PlaneGeometry(0.034, tall).toNonIndexed().translate(0, tall / 2, 0), ear = new THREE.OctahedronGeometry(0.075).scale(0.75, 2.3, 0.75).rotateZ(-0.25).translate(0.03, tall + 0.1, 0);
    for (const [g, plain] of [[stalk, null], [ear, ears[i % 3]]] as const) {
      const p = g.getAttribute('position'), colour = new Float32Array(p.count * 3), c = new THREE.Color();
      for (let k = 0; k < p.count; k++) (plain ? c.copy(plain) : c.copy(foot).lerp(stem, p.getY(k) / tall)).toArray(colour, k * 3);
      g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      // Lit from above like the field itself, so thin stalks don't flicker dark and light.
      const n = g.getAttribute('normal');
      for (let k = 0; k < n.count; k++) n.setXYZ(k, plain ? n.getX(k) * 0.5 : 0, 1, plain ? n.getZ(k) * 0.5 : 0);
      parts.push(g.rotateZ(lean).rotateY(turn).translate(x, 0, z));
    }
  }
  const shape = mergeGeometries(parts);
  shape.normalizeNormals();
  return shape;
}
