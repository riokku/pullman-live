import * as THREE from 'three';
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { carGeometry } from '../ambient';
import type { Terrain } from '../terrain';
import { bump, mph, stepCar, type CarInput, type CarState } from './car';
import { pushOutOfCircle, type BuildingIndex, type Circle, type Push } from './obstacles';
import type { RoadIndex } from './roads';

/** The chase camera sits this far behind the car and this high above it. */
const CAMERA_BACK = 13;
const CAMERA_UP = 5.5;
/** The car's body for bumping into things: two circles, front and back. */
const BODY_RADIUS = 1.15;
const BODY_OFFSET = 1.3;
const KEYS: Record<string, keyof Held> = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

interface Held { gas: boolean; brake: boolean; left: boolean; right: boolean }

/**
 * Drive mode: the first piece of the driving game. You get a car on the
 * nearest street, drive it around Pullman with the keyboard (or on-screen
 * pedals on a phone), and a chase camera follows. Map controls are switched
 * off while you drive and handed back, looking at the car, when you stop.
 */
export class DriveMode {
  active = false;
  onStop?: () => void;
  /** Other cars and buses near a spot, as circles to bump into. */
  traffic?: (x: number, z: number, within: number) => Circle[];
  private car: CarState = { x: 0, z: 0, heading: 0, speed: 0 };
  private readonly held: Held = { gas: false, brake: false, left: false, right: false };
  private readonly mesh: THREE.Mesh;
  private readonly panel: HTMLElement;
  private readonly pad: HTMLElement;
  private readonly speedo: HTMLElement;
  private readonly look = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();
  /** A little camera shake after a bump, fading out. */
  private shake = 0;
  /** How high the car sat last frame (it starts up on a bridge if it starts on one). */
  private height = Infinity;
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly controls: MapControls,
    private readonly terrain: Terrain,
    private readonly roads: RoadIndex,
    private readonly buildings: BuildingIndex,
  ) {
    this.mesh = new THREE.Mesh(carGeometry(), new THREE.MeshLambertMaterial({ color: '#ff6a3d', vertexColors: true }));
    this.mesh.name = 'drive-car';
    this.mesh.castShadow = true;
    this.mesh.scale.setScalar(1.15);

    this.panel = document.createElement('div');
    this.panel.className = 'drive-panel';
    this.panel.hidden = true;
    this.panel.innerHTML = `
      <div class="drive-speed" aria-live="off"><span>0</span> mph</div>
      <div class="drive-hint">W A S D or arrow keys · Esc to stop</div>
      <button type="button" class="drive-stop">Stop driving</button>`;
    // On touch screens: pedals and steering along the bottom (kept outside the panel so they can sit there).
    this.pad = document.createElement('div');
    this.pad.className = 'drive-pad';
    this.pad.hidden = true;
    this.pad.setAttribute('aria-hidden', 'true');
    this.pad.innerHTML = `
      <button type="button" data-key="left">◀</button><button type="button" data-key="right">▶</button>
      <button type="button" data-key="brake">Brake</button><button type="button" data-key="gas">Go</button>`;
    document.body.append(this.panel, this.pad);
    this.speedo = this.panel.querySelector('.drive-speed span')!;
    this.panel.querySelector('.drive-stop')!.addEventListener('click', () => this.stop());
    for (const pad of this.pad.querySelectorAll<HTMLButtonElement>('button')) {
      const key = pad.dataset.key as keyof Held;
      const set = (down: boolean) => (e: PointerEvent) => { e.preventDefault(); this.held[key] = down; };
      pad.addEventListener('pointerdown', set(true));
      for (const up of ['pointerup', 'pointercancel', 'pointerleave'] as const) pad.addEventListener(up, set(false));
    }

    // Capture keys before the map's own shortcuts see them, but only while driving.
    addEventListener('keydown', (e) => this.key(e, true), { capture: true });
    addEventListener('keyup', (e) => this.key(e, false), { capture: true });
    addEventListener('blur', () => this.releaseAll());
  }

  /** Puts a car on the street nearest the middle of the view, facing along it. */
  start(): boolean {
    if (this.active) return true;
    const spot = this.roads.nearestRoad(this.controls.target.x, this.controls.target.z, 2000);
    if (!spot) return false;
    this.car = { x: spot.x, z: spot.z, heading: spot.heading, speed: 0 };
    this.height = Infinity;
    this.active = true;
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.scene.add(this.mesh);
    this.panel.hidden = this.pad.hidden = false;
    document.body.classList.add('driving');
    this.placeCar();
    // Start the camera right behind the car rather than swooping in from the map view.
    this.chase(1);
    return true;
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.releaseAll();
    this.scene.remove(this.mesh);
    this.panel.hidden = this.pad.hidden = true;
    document.body.classList.remove('driving');
    this.controls.target.copy(this.mesh.position);
    this.controls.enabled = true;
    this.controls.update();
    this.onStop?.();
  }

  /** Called every frame while driving, in place of the map controls. */
  update(dt: number): void {
    if (!this.active) return;
    const input: CarInput = {
      pedal: (this.held.gas ? 1 : 0) - (this.held.brake ? 1 : 0),
      steer: (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0),
    };
    const next = stepCar(this.car, input, dt, this.roads.onRoad(this.car.x, this.car.z));
    // The edge of the map is a wall.
    const t = this.terrain;
    const x = THREE.MathUtils.clamp(next.x, t.minX + 20, t.maxX - 20);
    const z = THREE.MathUtils.clamp(next.z, t.minZ + 20, t.maxZ - 20);
    this.car = this.bumpIntoThings({ ...next, x, z, speed: x !== next.x || z !== next.z ? 0 : next.speed });
    this.shake = Math.max(0, this.shake - dt * 3);
    this.placeCar();
    // The rest of the map (detail, traffic, shadows) centres on the view's target, so keep it on the car.
    this.controls.target.copy(this.mesh.position);
    this.chase(1 - Math.exp(-dt * 5));
    this.speedo.textContent = String(mph(this.car.speed));
  }

  /**
   * Keeps the car out of buildings, other cars and buses: moves it back to
   * just touching, then bounces it off (see `bump`). It never gets stuck.
   */
  private bumpIntoThings(car: CarState): CarState {
    const traffic = this.traffic?.(car.x, car.z, 30) ?? [];
    let hit: Push | null = null;
    for (let pass = 0; pass < 2; pass++) {
      for (const along of [BODY_OFFSET, -BODY_OFFSET]) {
        const cx = car.x + Math.sin(car.heading) * along, cz = car.z + Math.cos(car.heading) * along;
        let push = this.buildings.push(cx, cz, BODY_RADIUS);
        for (const other of traffic) push ??= pushOutOfCircle(cx, cz, BODY_RADIUS, other);
        if (!push) continue;
        car = { ...car, x: car.x + push.dx, z: car.z + push.dz };
        hit = push;
      }
    }
    if (!hit) return car;
    const after = bump(car, hit.nx, hit.nz);
    this.shake = Math.max(this.shake, Math.min(1, Math.abs(car.speed - after.speed) / 12));
    return after;
  }

  /** The ground under the car: a bridge deck if it's driving over one, otherwise the land. */
  private groundAt(x: number, z: number): number {
    return this.roads.bridgeDeckAt(x, z, this.height) ?? this.terrain.heightAt(x, z);
  }

  /** Sits the car on the ground, tilted to follow the slope under it. */
  private placeCar(): void {
    const { x, z, heading } = this.car;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const h = (along: number, across: number) => this.groundAt(x + fx * along + fz * across, z + fz * along - fx * across);
    const front = h(2, 0), back = h(-2, 0), left = h(0, 1), right = h(0, -1);
    this.height = (front + back + left + right) / 4;
    this.mesh.position.set(x, this.height, z);
    this.euler.set(Math.atan2(back - front, 4), heading, Math.atan2(left - right, 2));
    this.mesh.rotation.copy(this.euler);
  }

  /** Moves the chase camera `amount` of the way towards its spot behind the car. */
  private chase(amount: number): void {
    const { x, z, heading } = this.car;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const back = this.car.speed < -0.5 ? -CAMERA_BACK : CAMERA_BACK; // look forwards when reversing too
    const cx = x - fx * back, cz = z - fz * back;
    const cy = Math.max(this.mesh.position.y + CAMERA_UP, this.terrain.heightAt(cx, cz) + 2);
    this.camera.position.lerp(this.spot.set(cx, cy, cz), amount);
    if (this.shake > 0) {
      const jolt = this.shake * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * jolt;
      this.camera.position.y += (Math.random() - 0.5) * jolt;
    }
    this.look.set(x + fx * 6, this.mesh.position.y + 1.2, z + fz * 6);
    this.camera.lookAt(this.look);
  }

  private key(e: KeyboardEvent, down: boolean): void {
    if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (down) this.stop();
    } else if (KEYS[e.code]) {
      this.held[KEYS[e.code]] = down;
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  private releaseAll(): void {
    this.held.gas = this.held.brake = this.held.left = this.held.right = false;
  }
}
