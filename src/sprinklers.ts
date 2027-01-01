import * as THREE from 'three';
import { Crowd, type Visitor } from './crowd';
import type { FrontDoor } from './houseKit';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { patchShader } from './shaderPatch';

/**
 * Lawn sprinklers on summer mornings and evenings (decision 0326), by Pullman's own watering
 * rules: before 10 am and after 6 pm, even house numbers on Tuesday, Thursday and Saturday, odd
 * ones on Wednesday, Friday and Sunday, and nobody on Monday. The city counts running through the
 * sprinkler as play, allowed at any time, so a few children do just that in the afternoon.
 */

export type Side = 'even' | 'odd';
/** A sprinkler on a lawn. The map has no house numbers, so which side of the street is even is made up. */
export interface Sprinkler { x: number; z: number; side: Side; /** Children play in this one in the afternoon. */ play?: boolean }

/** The share of houses that water their lawn, how far the water reaches (m), and how many lawns have children playing. */
const SHARE = 0.34, REACH = 3.2, PLAYING = 18;
/** How many spots to try on a lawn. */
const TRIES = 10;
/** The city's window: on before the first hour and from the second. And when children play. */
const UNTIL = 10, FROM = 18, UP = 5, BED = 22, PLAY = { from: 12, to: 18 };

/**
 * Who has one and where: out on the front lawn, with room for the water all round.
 * @param open whether there's only lawn at a spot
 */
export function lawnSprinklers(doors: readonly FrontDoor[], open: (x: number, z: number) => boolean): Sprinkler[] {
  const all: Sprinkler[] = [];
  for (const door of doors) {
    const rand = seededRandom(hashString(`sprinkler:${Math.round(door.x * 4)}:${Math.round(door.z * 4)}`));
    if (rand() > SHARE) continue;
    for (let t = 0; t < TRIES; t++) {
      const out = 3 + rand() * 4, along = (rand() < 0.5 ? -1 : 1) * (2 + rand() * 5);
      const x = door.x + door.nx * out - door.nz * along, z = door.z + door.nz * out + door.nx * along;
      // (The water may fall on a flower bed or the edge of a path, but most of it lands on grass.)
      let grass = 0;
      for (let a = 0; a < 8; a++) if (open(x + Math.cos(a * Math.PI / 4) * REACH * 0.7, z + Math.sin(a * Math.PI / 4) * REACH * 0.7)) grass++;
      if (grass < 7 || !open(x, z) || all.some((s) => Math.hypot(s.x - x, s.z - z) < REACH * 2)) continue;
      // Houses facing each other are on opposite sides of their street.
      all.push({ x, z, side: door.nx + door.nz * 0.9 > 0 ? 'even' : 'odd' });
      break;
    }
  }
  const every = Math.max(1, Math.floor(all.length / PLAYING));
  for (let i = Math.floor(every / 2), n = 0; i < all.length && n < PLAYING; i += every, n++) all[i].play = true;
  return all;
}

/** Which are on: whose day it is, and whether it's the children's time. `weekday` runs from 0, Sunday. */
export function watering(season: Season, wet: boolean, weekday: number, hour: number): { side: Side | null; play: boolean } {
  if (season !== 'summer' || wet) return { side: null, play: false };
  const inWindow = (hour >= UP && hour < UNTIL) || (hour >= FROM && hour < BED);
  return { side: !inWindow || weekday === 1 ? null : weekday % 2 === 0 && weekday > 0 ? 'even' : 'odd', play: hour >= PLAY.from && hour < PLAY.to };
}

/** Whether a sprinkler's running. */
export function running(s: Sprinkler, now: { side: Side | null; play: boolean }): boolean {
  return s.side === now.side || (now.play && !!s.play);
}

/** Children dancing in the water, and one running through it and back. */
export function splashing(spots: readonly Sprinkler[], first = 0): Visitor[] {
  return spots.filter((s) => s.play).flatMap(({ x, z }, i): Visitor[] => {
    const a = (i + first) * 2.1, at = (turn: number, far: number) => ({ x: x + Math.sin(a + turn) * far, z: z + Math.cos(a + turn) * far, face: a + turn + Math.PI });
    return [
      { act: 'dance', ...at(0, 1.5), young: true },
      { act: 'cheer', ...at(2.3, 1.8), young: true },
      { act: 'stroll', ...at(4.2, 2.6), far: 5, young: true },
    ];
  });
}

/** Three curved sheets of drops thrown out from the middle, for one sprinkler. `uv` runs out along the throw and across it. */
function waterShape(): THREE.BufferGeometry {
  const position: number[] = [], uv: number[] = [], index: number[] = [], ARMS = 3, LONG = 7;
  for (let arm = 0; arm < ARMS; arm++) {
    for (const lean of [-1, 1]) {
      const first = position.length / 3;
      for (let i = 0; i <= LONG; i++) {
        const t = i / LONG, far = 0.08 + REACH * t, high = 0.16 + 4.6 * t * (1 - t) * 0.95, a = (arm / ARMS) * Math.PI * 2 - t * 0.55, wide = 0.05 + 0.42 * t;
        for (const side of [-1, 1]) {
          // Two sheets cross each other, so it has body from every side.
          const across = side * wide;
          position.push(Math.sin(a) * far + Math.cos(a) * across, high + side * lean * wide * 0.55, Math.cos(a) * far - Math.sin(a) * across);
          uv.push(t, (side + 1) / 2);
        }
        if (i < LONG) { const v = first + i * 2; index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  return geometry;
}

/** Drawn within this distance of the camera (m), picked again each time it has moved this far, and at most this many. */
const WITHIN = 380, MOVED = 25, MOST = 140;
/** Children are drawn this close (m). */
const SEEN = 220;

export class Sprinklers {
  readonly group = new THREE.Group();
  private readonly water: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly time = { value: 0 };
  private readonly from = new THREE.Vector3(Infinity, 0, 0);
  /** The children at each lawn, made when you first come near it. */
  private readonly children = new Map<Sprinkler, Crowd>();
  private now: { side: Side | null; play: boolean } = { side: null, play: false };
  private asked = Infinity;
  private hidden = false;
  private readonly playing: readonly Sprinkler[];
  /** With "reduce motion" on, the water hangs still. */
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(readonly spots: readonly Sprinkler[], private readonly groundAt: (x: number, z: number) => number) {
    this.playing = spots.filter((s) => s.play);
    const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    patchShader(material, 'sprinkler', (shader) => {
      shader.uniforms.uTime = this.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vThrown;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // Each turns in its own time.
          float own = dot(instanceMatrix[3].xz, vec2(0.37, 0.61)), turn = uTime * 2.1 + own;
          transformed.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * transformed.xz;
          vThrown = vec3(uv, own);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vThrown;')
        .replace('#include <opaque_fragment>', `
          // Streaks of drops flying outwards, closer together and fading where the water comes down.
          float lane = floor(vThrown.y * 5.0), gone = fract(sin(lane * 12.9 + vThrown.z) * 43758.5);
          float drop = smoothstep(0.25, 0.6, abs(fract(vThrown.x * 4.0 - uTime * 2.6 + gone) - 0.5) * 2.0);
          float edge = 1.0 - pow(abs(vThrown.y * 2.0 - 1.0), 3.0);
          diffuseColor.a = (0.22 + 0.6 * drop) * edge * (1.0 - smoothstep(0.72, 1.0, vThrown.x));
          outgoingLight *= mix(vec3(0.72, 0.88, 0.96), vec3(1.0), drop);
          #include <opaque_fragment>`);
    });
    this.water = new THREE.InstancedMesh(waterShape(), material, MOST);
    this.heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.16, 0.22, 6).translate(0, 0.11, 0), new THREE.MeshLambertMaterial({ color: '#3f8f57' }), MOST);
    for (const mesh of [this.water, this.heads]) { mesh.frustumCulled = false; mesh.count = 0; this.group.add(mesh); }
    this.group.name = 'sprinklers';
    this.group.traverse((o) => { o.raycast = () => {}; }); // never picked by taps or clicks
    this.group.visible = false;
  }

  /** Puts them away (in the food fight). */
  set away(away: boolean) { this.hidden = away; }

  /** How many are running now. */
  get on(): number { return this.spots.filter((s) => running(s, this.now)).length; }

  /** Every frame. It asks who's watering (`now`) once a second. */
  update(dt: number, camera: THREE.Vector3, now: () => { side: Side | null; play: boolean }): void {
    if ((this.asked += dt) > 1) {
      this.asked = 0;
      const next = now();
      if (next.side !== this.now.side || next.play !== this.now.play) { this.now = next; this.from.x = Infinity; }
    }
    this.group.visible = !this.hidden && (this.now.side !== null || this.now.play);
    if (!this.group.visible) return;
    if (!this.still) this.time.value = (this.time.value + dt) % 1000;
    if (Math.hypot(camera.x - this.from.x, camera.z - this.from.z) > MOVED || this.from.x === Infinity) this.pick(camera);
    for (const { group } of this.children.values()) group.visible = false;
    if (this.now.play) for (const s of this.playing) if (Math.hypot(s.x - camera.x, s.z - camera.z) < SEEN) this.childrenAt(s).update(dt, camera.x, camera.z);
  }

  /** Whether a car here is driving through the water. */
  wets(x: number, z: number): boolean {
    return this.group.visible && this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < REACH && running(s, this.now));
  }

  private childrenAt(s: Sprinkler): Crowd {
    let crowd = this.children.get(s);
    if (!crowd) {
      this.children.set(s, crowd = new Crowd(splashing([s], this.playing.indexOf(s)), this.groundAt, {}, 326 + this.playing.indexOf(s)));
      crowd.group.traverse((o) => { o.raycast = () => {}; });
      this.group.add(crowd.group);
    }
    crowd.group.visible = true;
    return crowd;
  }

  private pick(camera: THREE.Vector3): void {
    this.from.copy(camera);
    const far = (s: Sprinkler) => Math.hypot(s.x - camera.x, s.z - camera.z), at = new THREE.Matrix4();
    const near = this.spots.filter((s) => running(s, this.now) && far(s) < WITHIN).sort((a, b) => far(a) - far(b)).slice(0, MOST);
    near.forEach((s, i) => { at.makeTranslation(s.x, this.groundAt(s.x, s.z), s.z); this.water.setMatrixAt(i, at); this.heads.setMatrixAt(i, at); });
    for (const mesh of [this.water, this.heads]) { mesh.count = near.length; mesh.instanceMatrix.needsUpdate = true; }
  }
}
