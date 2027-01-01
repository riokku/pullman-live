import * as THREE from 'three';
import { DETAIL_TIME } from './details';
import { merged, painted } from './drive/scenery';
import { fanSeats, gameDayPreview, homeGameOn, type HomeGame, STADIUM, tailgateSpots } from './gameDay';
import { FIELD } from './fieldPlay';
import { FieldLife } from './fieldPicture';
import { CREAM, CRIMSON, GRAY, lettering, logoPatch, stampLogo, takes, WHITE } from './gameDayKit';
import { clearOfMotorhomes, motorhomeSpots } from './motorhomes';
import type { ParkingSpace } from './parkedCars';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { Tailgates } from './tailgatePicture';
import { paintByInstance } from './trafficCars';

const OTHERS = ['#2f5d8a', '#2f2a2a', '#d9a441', '#4f7a4a'];
/** The game's only played while the view's within this far of the stadium (metres). */
const FIELD_SEEN_WITHIN = 700;
/** How much the crowd has to shout about, 0 to 1. */
const JOY = { value: 0 };
/** The flags along the top of the north stand: their row, and where it starts and ends (metres). */
const RIM = { z: -166.6, from: 1224, to: 1330, every: 9.5, high: 5 };
const HOW_MANY = { fans: 9000, tailgates: 60, motorhomes: 9 }, ON_PHONES = { fans: 3200, tailgates: 26, motorhomes: 4 };

/** The parking lots near the stadium: their empty and taken spaces, the cars, and whether the ground's clear for a game at a spot. */
export interface Lots { spaces: readonly ParkingSpace[]; cars: readonly { x: number; z: number }[]; open: (x: number, z: number) => boolean }

interface Pole { x: number; y: number; z: number; turn: number; high: number }

/** Shirts in the stands: mostly crimson. */
function shirt(random: () => number): string {
  const r = random(), pick = (from: readonly string[]) => from[Math.floor(random() * from.length)];
  return r < 0.66 ? pick(CRIMSON) : r < 0.82 ? pick(GRAY) : r < 0.92 ? CREAM : pick(OTHERS);
}

/** Game day at Martin Stadium: the stands full of fans doing the wave, flags along the rim, and tailgates in the lots. Built the first time it's wanted. */
export class GameDay {
  /** To hide it all for a while (a fight). What shows and hides with game day itself is inside. */
  readonly group = new THREE.Group();
  private readonly things = new THREE.Group();
  /** Someone's pressed the button: on or off, whatever the date. */
  private asked: boolean | undefined = gameDayPreview(location.search);
  private town: THREE.Mesh | null = null;
  private lots: Lots | null = null;
  private tailgates: Tailgates | null = null;
  private onField: FieldLife | null = null;
  private seated = false;
  private pitched = false;
  private checkedAt = -Infinity;
  game: HomeGame | null = null;
  /** Called when it's switched on or off. */
  onChange: (() => void) | null = null;
  /** Called with the tailgates, once they're up. */
  onTailgates: ((tailgates: Tailgates) => void) | null = null;

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean) {
    this.group.name = 'game-day';
    this.group.add(this.things);
    this.things.visible = false;
  }

  get on(): boolean { return this.asked ?? !!this.game; }

  toggle(): void { this.asked = !this.on; this.show(); }

  /** The stadium's model is in. */
  stadiumReady(town: THREE.Mesh): void { this.town = town; this.show(); }

  /** The parking lots have their cars. */
  lotsReady(lots: Lots): void { this.lots = lots; this.show(); }

  /** Call each frame with the map's time: it comes on by itself on the day of a home game. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible) {
      this.tailgates?.update(dt, view.x, view.z);
      if (this.onField && Math.hypot(view.x - STADIUM.x, view.z - STADIUM.z) < FIELD_SEEN_WITHIN) { this.onField.update(dt); JOY.value = this.onField.joy; }
    }
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const game = homeGameOn(date);
    if (game === this.game && this.things.visible === this.on) return;
    this.game = game;
    this.show();
  }

  private show(): void {
    if (this.on) {
      if (this.town && !this.seated) { this.seated = true; this.fillStands(this.town); }
      if (this.lots && !this.pitched) { this.pitched = true; this.tailgate(this.lots); }
    }
    this.things.visible = this.on;
    this.onChange?.();
  }

  private fillStands(town: THREE.Mesh): void {
    const ray = new THREE.Raycaster(), random = seededRandom(1916), field = this.groundAt(STADIUM.x, STADIUM.z);
    ray.firstHitOnly = true;
    ray.ray.direction.set(0, -1, 0);
    const top = (x: number, z: number) => { ray.ray.origin.set(x, field + 120, z); return ray.intersectObject(town, false)[0]?.point.y ?? null; };
    this.onField = new FieldLife(top(FIELD.x, FIELD.z) ?? field, this.phone);
    this.things.add(this.onField.group);
    const seats = fanSeats(top, field, random, this.phone ? ON_PHONES.fans : HOW_MANY.fans);
    const shape = fanShape(), fans = new THREE.InstancedMesh(shape, fanPaint(), Math.max(1, seats.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const cheer = new Float32Array(seats.length * 2);
    // (Fewer of them on a phone, each a bit bigger, to fill the same stands.)
    const wide = this.phone ? 1.35 : 1;
    seats.forEach((seat, i) => {
      const size = 0.9 + random() * 0.2;
      fans.setMatrixAt(i, m.compose(new THREE.Vector3(seat.x, seat.y, seat.z), q.setFromAxisAngle(up, seat.heading + (random() - 0.5) * 0.5), new THREE.Vector3(size * wide, size, size * wide)));
      fans.setColorAt(i, c.set(shirt(random)));
      cheer[i * 2] = seat.round; cheer[i * 2 + 1] = random();
    });
    fans.count = seats.length;
    shape.setAttribute('cheer', new THREE.InstancedBufferAttribute(cheer, 2));
    fans.name = 'fans';
    fans.computeBoundingSphere();
    this.things.add(fans);
    const poles: Pole[] = [];
    for (let x = RIM.from; x <= RIM.to; x += RIM.every) { const y = top(x, RIM.z); if (y !== null && y - field > 15) poles.push({ x, y: y - 0.3, z: RIM.z, turn: 0, high: RIM.high }); }
    this.fly(poles);
  }

  private tailgate({ spaces, cars, open }: Lots): void {
    // The motorhomes came early, for the spots with room for them; the canopies fill in round them.
    const many = this.phone ? ON_PHONES : HOW_MANY, homes = motorhomeSpots(spaces, cars, many.motorhomes);
    const spots = tailgateSpots(spaces.filter((s) => clearOfMotorhomes(s, homes)), cars, many.tailgates);
    if (!spots.length) return;
    this.tailgates = new Tailgates(spots, this.groundAt, open, this.phone, homes);
    this.things.add(this.tailgates.group);
    this.fly(this.tailgates.poles);
    this.onTailgates?.(this.tailgates);
  }

  /** Flags on poles, waving. */
  private fly(poles: readonly Pole[]): void {
    if (!poles.length) return;
    const flags = new THREE.InstancedMesh(flagShape(), flying(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), poles.length), sticks = new THREE.InstancedMesh(painted(new THREE.CylinderGeometry(0.035, 0.05, 1, 6).translate(0, 0.5, 0), '#e9e4d8'), new THREE.MeshLambertMaterial({ vertexColors: true }), poles.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    poles.forEach((p, i) => {
      sticks.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.identity(), new THREE.Vector3(1, p.high, 1)));
      flags.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y + p.high - 1.15, p.z), q.setFromAxisAngle(up, p.turn), new THREE.Vector3(1, 1, 1)));
      flags.setColorAt(i, c.set([CRIMSON[0], GRAY[1], CRIMSON[2], CREAM][i % 4]));
    });
    flags.computeBoundingSphere(); sticks.computeBoundingSphere();
    // (Its folds fall on the flag's own, so it ripples with it.)
    const logo = logoPatch(0.85, 4).translate(0.87, 0.5, 0), print = lettering();
    print.side = THREE.DoubleSide;
    this.things.add(flags, sticks, stampLogo(flags, logo, (i) => (i % 2 ? CRIMSON[0] : WHITE), flying(print)));
  }
}

/** Someone in the stands, seen from afar: a shirt, legs, and a head in a cap of the same colour. */
function fanShape(): THREE.BufferGeometry {
  const legs = new THREE.BoxGeometry(0.36, 0.5, 0.26).translate(0, 0.25, 0), body = new THREE.CylinderGeometry(0.17, 0.25, 0.62, 5, 1, true).translate(0, 0.8, 0), head = new THREE.CylinderGeometry(0.13, 0.11, 0.2, 6, 1, true).translate(0, 1.2, 0), cap = new THREE.ConeGeometry(0.155, 0.13, 6).translate(0, 1.36, 0);
  return merged([takes(painted(legs, '#3b4658'), false), takes(painted(body, '#ffffff'), true), takes(painted(head, '#c98f6b'), false), takes(painted(cap, '#e8e8e8'), true)]);
}

/** They jiggle about, every so often the wave comes round, and they leap about when the Cougars do well. */
function fanPaint(): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintByInstance(material);
  patchShader(material, 'cheering', (shader) => {
    Object.assign(shader.uniforms, { uTime: DETAIL_TIME, uJoy: JOY });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cheer;\nuniform float uTime, uJoy;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float wave = pow(max(0.0, cos(cheer.x - uTime * 0.75)), 40.0);
transformed.y += position.y * wave * 0.4 + wave * 0.35 + (0.05 + 0.3 * uJoy) * abs(sin(uTime * (3.0 + 2.0 * cheer.y) + cheer.y * 40.0));`);
  });
  return material;
}

/** A flag 1.7 metres long, flying from its pole along +x. */
function flagShape(): THREE.BufferGeometry { return new THREE.PlaneGeometry(1.7, 1.05, 8, 1).translate(0.87, 0.5, 0); }

/** Makes a flag's material ripple in the wind. */
function flying(material: THREE.Material): THREE.Material {
  patchShader(material, 'flying', (shader) => {
    shader.uniforms.uTime = DETAIL_TIME;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float loose = position.x / 1.7;
transformed.z += loose * 0.24 * sin(position.x * 4.2 - uTime * 6.0 + instanceMatrix[3].x);
transformed.y -= loose * loose * 0.16;`);
  });
  return material;
}
