import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Ground } from './effects';
import type { Arena } from './fight';
import { clamp } from './poses';

const LONG = 1.5;
export const HIGH = 0.72;

/** One bale, pulled in where the twine's tied, with wisps sticking out all over. (`fine` is how smoothly its corners round: less where there are many.) */
export function baleShape(random: () => number, fine = 5): THREE.BufferGeometry {
  const box = new RoundedBoxGeometry(LONG, HIGH, HIGH, fine, 0.07), p = box.getAttribute('position'), uv = box.getAttribute('uv'), n = box.getAttribute('normal');
  const shade: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), lump = 1 + 0.035 * Math.sin(x * 9 + y * 7) * Math.sin(z * 8 + x * 4);
    p.setXYZ(i, x * lump, y * lump, z * lump);
    // Strands run along the bale on its sides; its ends show cut stalks.
    if (Math.abs(n.getX(i)) > 0.7) uv.setXY(i, 0.75 + (z / HIGH) * 0.23, y / HIGH + 0.5);
    else uv.setXY(i, (x / LONG + 0.5) * 0.48 + 0.01, (Math.abs(n.getY(i)) > 0.7 ? z : y) / HIGH + 0.5);
    const k = 0.72 + 0.32 * (y / HIGH + 0.5);
    shade.push(k, k, k);
  }
  box.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const wisps: number[] = [], uvs: number[] = [], light: number[] = [], side = new THREE.Vector3(), out = new THREE.Vector3(), at = new THREE.Vector3();
  for (let i = 0; i < 110; i++) {
    const k = Math.floor(random() * p.count);
    at.fromBufferAttribute(p, k); out.fromBufferAttribute(n, k);
    // Spread them over the flats, not just the corners the box has points at.
    if (Math.abs(out.x) < 0.7) at.x = (random() - 0.5) * LONG * 0.95; else at.z = (random() - 0.5) * HIGH * 0.9;
    side.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const long = 0.05 + random() * 0.11, tip = at.clone().addScaledVector(out, long * 0.6).addScaledVector(side, long);
    side.cross(out).normalize().multiplyScalar(0.008);
    wisps.push(at.x - side.x, at.y - side.y, at.z - side.z, at.x + side.x, at.y + side.y, at.z + side.z, tip.x, tip.y, tip.z);
    uvs.push(0.2, 0.5, 0.21, 0.5, 0.2, 0.52);
    const l = 1 + random() * 0.35;
    for (let v = 0; v < 3; v++) light.push(l, l, l);
  }
  const loose = new THREE.BufferGeometry();
  loose.setAttribute('position', new THREE.Float32BufferAttribute(wisps, 3));
  loose.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  loose.setAttribute('color', new THREE.Float32BufferAttribute(light, 3));
  loose.computeVertexNormals();
  return mergeGeometries([box.index ? box.toNonIndexed() : box, loose]);
}

/** Painted straw: strands along the left half, with two ties of twine, and cut ends on the right. */
export function strawPicture(random: () => number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext('2d')!, straws = ['#f3cf74', '#e2b04a', '#c98f34', '#fbe3a0', '#d9a548', '#a87427'];
  pen.fillStyle = '#c48d38';
  pen.fillRect(0, 0, 1024, 256);
  pen.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = random() * 500, y = random() * 256, long = 14 + random() * 46;
    pen.strokeStyle = straws[Math.floor(random() * straws.length)]; pen.lineWidth = 1 + random() * 2; pen.globalAlpha = 0.75;
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + long / 2, y + (random() - 0.5) * 10, Math.min(506, x + long), y + (random() - 0.5) * 16); pen.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    const x = 518 + random() * 500, y = random() * 256, r = 2 + random() * 3;
    pen.globalAlpha = 0.85; pen.fillStyle = straws[Math.floor(random() * straws.length)]; pen.beginPath(); pen.ellipse(x, y, r, r * 0.8, random() * 3, 0, 7); pen.fill();
    pen.globalAlpha = 0.5; pen.fillStyle = '#7a4f1c'; pen.beginPath(); pen.arc(x, y, r * 0.4, 0, 7); pen.fill();
  }
  pen.globalAlpha = 1;
  for (const x of [118, 386]) for (const [colour, wide, off] of [['#7a4f1c', 11, 0], ['#c8412f', 6, 0], ['#f08a6a', 2, -1.5]] as const) {
    pen.strokeStyle = colour; pen.lineWidth = wide; pen.beginPath(); pen.moveTo(x + off, -4); pen.lineTo(x + off, 260); pen.stroke();
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** The stacks, which burst when someone's sent into them and pop back up again. */
export class Bales {
  private readonly m = new THREE.Matrix4();
  private moved = false;
  constructor(readonly mesh: THREE.InstancedMesh, private readonly places: readonly THREE.Matrix4[]) {}

  /** `burst` is where bales have gone, and how long until they're back (seconds). */
  update(burst: readonly { x: number; z: number; left: number }[]): void {
    if (!burst.length && !this.moved) return;
    this.moved = burst.length > 0;
    this.places.forEach((place, i) => {
      const e = place.elements, gone = burst.find((b) => Math.hypot(b.x - e[12], b.z - e[14]) < 1.75);
      // Back in the last third of a second, a bit too big at first.
      const u = gone ? clamp(1 - gone.left / 0.35) : 1, size = u <= 0 ? 0.001 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
      this.mesh.setMatrixAt(i, this.m.copy(place).scale(BACK.setScalar(Math.max(0.001, size))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const BACK = new THREE.Vector3();

/** Straw bales across both ends of the street, stacked a little carelessly, and in a row down each side where there are no shops. */
export function buildBales(arena: Arena, ground: Ground, random: () => number): Bales {
  const shape = baleShape(random, arena.baled ? 2 : 5), c = new THREE.Color();
  const places: THREE.Matrix4[] = [], up = new THREE.Vector3(0, 1, 0), along = Math.atan2(arena.alongX, arena.alongZ);
  for (const end of [-1, 1]) for (const [row, from] of [[0, 0], [1, 0.8]]) for (let w = -arena.halfWidth + 1 + from; w <= arena.halfWidth - 1 - from; w += 1.58) {
    if (row && random() < 0.35) continue;
    const l = end * (arena.halfLength + 0.55 + random() * 0.2), x = arena.x + l * arena.alongX - w * arena.alongZ, z = arena.z + l * arena.alongZ + w * arena.alongX;
    places.push(new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) + 0.34 + row * 0.7, z), new THREE.Quaternion().setFromAxisAngle(up, along + (random() - 0.5) * 0.24), new THREE.Vector3(1, 1, 1)));
  }
  if (arena.baled) for (const side of [-1, 1]) for (let l = -arena.halfLength - 0.3; l <= arena.halfLength + 0.6; l += 1.6) {
    const w = side * (arena.halfWidth + 0.5 + random() * 0.15), x = arena.x + l * arena.alongX - w * arena.alongZ, z = arena.z + l * arena.alongZ + w * arena.alongX;
    // (Lying with the slope, each end on the ground.)
    const ux = Math.sin(along), uz = Math.cos(along), tilt = Math.atan2(ground(x + ux * 0.7, z + uz * 0.7) - ground(x - ux * 0.7, z - uz * 0.7), 1.4);
    places.push(new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) + 0.34, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, along - Math.PI / 2 + (random() - 0.5) * 0.12, tilt, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  }
  const bales = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ map: strawPicture(random), vertexColors: true, side: THREE.DoubleSide }), places.length);
  places.forEach((m, i) => { bales.setMatrixAt(i, m); bales.setColorAt(i, c.setScalar(0.9 + random() * 0.18)); });
  bales.castShadow = bales.receiveShadow = true;
  bales.raycast = () => {};
  bales.name = 'fight-bales';
  return new Bales(bales, places);
}
