import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SoupPicture } from './cookGear';
import type { Ground } from './effects';
import { SOUP } from './fight';
import { LandingMarks } from './harvestEffects';
import { painted } from './props';
import { VAT, type Vat } from './vat';

const SIDES = 36;
/** How high the chili stands in it, and how high its dollops go over the straight line to where they land (metres). */
const FULL = VAT.high - 0.16, ARC = 4.6;

/** The great copper vat of chili, stirred by its own paddle: it shakes and swells before it boils over, and then the dollops fly (its rules are in vat.ts). */
export class VatPicture {
  readonly group = new THREE.Group();
  private readonly pot = new THREE.Group();
  private readonly chili: THREE.Mesh;
  private readonly paddle: THREE.Mesh;
  private readonly bubbles: THREE.InstancedMesh;
  private readonly flying: THREE.InstancedMesh;
  private readonly puddles: SoupPicture[];
  private readonly marks: LandingMarks;
  private readonly m = new THREE.Matrix4();
  private readonly top = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Euler();
  /** Seconds since someone last went in. */
  private plopped = 9;

  constructor(at: { x: number; z: number }, private readonly ground: Ground) {
    this.group.name = 'fight-vat';
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), y = ground(at.x, at.z);
    this.pot.position.set(at.x, y, at.z);
    this.top.set(at.x, y + FULL, at.z);
    const body = new THREE.Mesh(potShape(), paint);
    this.chili = new THREE.Mesh(chiliShape(), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: '#a8683a', emissive: '#3a1404' }));
    this.paddle = new THREE.Mesh(paddleShape(), paint);
    const blob = new THREE.SphereGeometry(1, 12, 9), wet = new THREE.MeshPhongMaterial({ color: '#e0702a', emissive: '#5a2006', shininess: 90, specular: '#ffd9a0' });
    this.bubbles = new THREE.InstancedMesh(blob, wet, 9);
    this.flying = new THREE.InstancedMesh(dollopShape(), this.chili.material as THREE.Material, VAT.dollops);
    // (Their copies come and go, so they aren't thinned with the rest of the town: see nearby.ts.)
    for (const o of [this.bubbles, this.flying]) o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flying.frustumCulled = false;
    this.pot.add(body, this.chili, this.paddle, this.bubbles);
    body.castShadow = body.receiveShadow = this.paddle.castShadow = this.flying.castShadow = true;
    this.puddles = Array.from({ length: VAT.dollops }, () => new SoupPicture(ground, VAT.wide));
    this.marks = new LandingMarks(ground, VAT.dollops);
    this.group.add(this.pot, this.flying, this.marks.group, ...this.puddles.map((p) => p.group));
    this.group.traverse((o) => { o.raycast = () => {}; });
    this.update(null, 0, 0);
  }

  /** Someone's gone in. */
  plop(): void { this.plopped = 0; }

  /** A dollop's come down there. */
  splat(vat: Vat, x: number, z: number): void { const i = vat.dollops.findIndex((d) => d.x === x && d.z === z); if (i >= 0) this.puddles[i].splat(x, z); }

  update(vat: Vat | null, dt: number, time: number): void {
    this.plopped += dt;
    const going = vat && vat.state !== 'waiting' && vat.t < VAT.warns + VAT.every * VAT.dollops, cross = going ? Math.min(1, vat.t / VAT.warns) : 0, plop = Math.exp(-this.plopped * 5);
    // It trembles harder and harder, and swells.
    this.pot.rotation.set(0.022 * cross * Math.sin(time * 47), 0, 0.022 * cross * Math.sin(time * 39));
    this.pot.scale.set(1 + 0.035 * cross + 0.05 * plop * Math.sin(this.plopped * 24), 1 + 0.05 * cross * Math.sin(time * 17) - 0.1 * plop * Math.sin(this.plopped * 24), 1 + 0.035 * cross + 0.05 * plop * Math.sin(this.plopped * 24));
    this.chili.position.y = FULL + 0.1 * cross;
    const round = time * (0.9 + 3 * cross);
    this.paddle.position.set(Math.cos(round) * 0.5, FULL, Math.sin(round) * 0.5);
    this.paddle.rotation.y = -round;
    for (let i = 0; i < this.bubbles.count; i++) {
      // Each swells and is gone, over and over, somewhere else each time.
      const beat = time * (0.5 + cross * 1.4) + i * 0.37, n = Math.floor(beat), u = beat - n, a = (i * 2.4 + n * 1.9) % 6.283, r = VAT.r * (0.18 + 0.62 * ((i * 0.37 + n * 0.61) % 1)), size = (0.09 + 0.05 * (i % 3) + 0.08 * cross) * Math.sin(Math.min(1, u * 1.25) * Math.PI);
      this.bubbles.setMatrixAt(i, this.m.makeScale(size, size * 0.8, size).setPosition(Math.cos(a) * r, this.chili.position.y, Math.sin(a) * r));
    }
    this.bubbles.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < VAT.dollops; i++) {
      const d = vat?.dollops[i], flown = d ? vat!.flown(d) : -1, age = d ? vat!.puddle(d) : null;
      const up = flown >= 0 && flown < 1;
      this.marks.set(i + 1, d && flown < 1 ? { x: d.x, z: d.z, r: VAT.wide, fill: vat!.t / (d.leaves + VAT.flies) } : null);
      this.puddles[i].update(dt, age !== null && age < VAT.lasts ? (age < 0.5 ? age : 0.5 + ((age - 0.5) * (SOUP.lasts - 0.5)) / (VAT.lasts - 0.5)) : null);
      if (!up) { this.flying.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; }
      const wobble = 1 + 0.16 * Math.sin(flown * 24), size = 0.4;
      this.m.makeRotationFromEuler(this.turn.set(flown * (4 + i), i, flown * 3)).scale(this.size.set(size * wobble, size / wobble, size * wobble)).setPosition(this.top.x + (d!.x - this.top.x) * flown, this.top.y + (this.ground(d!.x, d!.z) - this.top.y) * flown + 4 * ARC * flown * (1 - flown), this.top.z + (d!.z - this.top.z) * flown);
      this.flying.setMatrixAt(i, this.m);
    }
    this.flying.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { this.bubbles.dispose(); this.flying.dispose(); }
}

/** Copper, with a rolled rim, rivets, a handle each side and a band of crimson, on a low wooden deck. */
function potShape(): THREE.BufferGeometry {
  const { r, high } = VAT, parts: THREE.BufferGeometry[] = [];
  const side = [[0.72, 0.1], [0.9, 0.18], [1, 0.42], [1, 0.75], [0.96, 0.95]].map(([out, up]) => new THREE.Vector2(r * out, high * up));
  parts.push(painted(new THREE.LatheGeometry(side, SIDES), '#c8743a'));
  parts.push(painted(new THREE.LatheGeometry([[0.97, 0.9], [0.9, 0.84], [0.88, 0.6]].map(([out, up]) => new THREE.Vector2(r * out, high * up)), SIDES), '#7a3f22'));
  parts.push(painted(new THREE.TorusGeometry(r * 0.97, 0.075, 8, SIDES).rotateX(Math.PI / 2).translate(0, high * 0.95, 0), '#f0a95c'));
  parts.push(painted(new THREE.CylinderGeometry(r * 1.012, r * 1.012, high * 0.2, SIDES, 1, true).translate(0, high * 0.58, 0), '#a8283c'));
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; parts.push(painted(new THREE.SphereGeometry(0.045, 6, 5).translate(Math.cos(a) * r * 1.0, high * 0.82, Math.sin(a) * r * 1.0), '#ffd08a')); }
  for (const way of [-1, 1]) parts.push(painted(new THREE.TorusGeometry(0.24, 0.055, 7, 14).rotateY(Math.PI / 2).translate(way * (r + 0.07), high * 0.74, 0), '#8a4a24'));
  // Lentils painted round the band.
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; parts.push(painted(new THREE.SphereGeometry(0.085, 8, 6).scale(1, 1, 0.35).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * r * 1.02, high * 0.58, Math.sin(a) * r * 1.02), '#ffd257')); }
  // (Deep enough to stand on a slope.)
  parts.push(painted(new THREE.CylinderGeometry(r * 1.06, r * 1.1, 0.6, 20).translate(0, -0.17, 0), '#9a6a3c'));
  return merge(parts);
}

/** What's in it: lentils, beans, and bits of carrot, pepper and corn. */
const BITS = ['#a3a044', '#8a2a14', '#ff9a24', '#6fae3a', '#f0c46a'];

/** A lumpy dollop a metre round, with the bits sticking out of it. */
function dollopShape(): THREE.BufferGeometry {
  const lump = new THREE.SphereGeometry(1, 18, 13), p = lump.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 4.1 + 1) * Math.cos(z * 3.7) + 0.09 * Math.sin(y * 5.3 + z * 2); p.setXYZ(i, x * k, y * k, z * k); }
  lump.computeVertexNormals();
  const parts = [painted(lump, '#d9651f')];
  for (let i = 0; i < 26; i++) { const up = 1 - (2 * (i + 0.5)) / 26, a = i * 2.399, out = Math.sqrt(1 - up * up); parts.push(painted(new THREE.SphereGeometry(0.15, 7, 5).scale(1.2, 0.7, 1).rotateY(a).translate(Math.cos(a) * out, up, Math.sin(a) * out), BITS[i % BITS.length])); }
  return merge(parts);
}

/** Thick and orange-brown, with the bits floating in it. */
function chiliShape(): THREE.BufferGeometry {
  const r = VAT.r * 0.91, parts = [painted(new THREE.CylinderGeometry(r, r, 0.05, SIDES), '#d9651f')];
  for (let i = 0; i < 34; i++) { const a = i * 2.399, out = r * 0.94 * Math.sqrt((i + 0.5) / 34); parts.push(painted(new THREE.SphereGeometry(0.06, 7, 5).scale(1.2, 0.5, 1).rotateY(a).translate(Math.cos(a) * out, 0.035, Math.sin(a) * out), BITS[i % BITS.length])); }
  return merge(parts);
}

/** A long wooden paddle leaning out of it. */
function paddleShape(): THREE.BufferGeometry {
  return merge([painted(new THREE.CylinderGeometry(0.045, 0.055, 2.1, 8).translate(0, 0.75, 0), '#a8743c'), painted(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 1.82, 0), '#c98a4a')]).rotateZ(-0.42);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry { for (const p of parts) p.deleteAttribute('uv'); return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); }
