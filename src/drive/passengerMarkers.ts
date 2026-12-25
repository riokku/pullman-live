import * as THREE from 'three';
import { dressed, peopleFinish, townspeople, type Person } from '../peopleKit';
import type { Terrain } from '../terrain';
import type { Spot } from './passengers';
import { WAITING } from './passengers';
import { grainAlong, IRON, timber } from './timber';

const PICK_UP = new THREE.Color('#ffd23f');
const DROP_OFF = new THREE.Color('#3ddc84');
/** Passengers in a hurry wait under an orange beam. */
const HURRY = new THREE.Color('#ff8a3d');

/** The arrow floats this high over the car's base (metres), and is this big. */
const ARROW_HEIGHT = 3.7;
const ARROW_SIZE = 0.68;

/** The arrow's outline, pointing up the page, with `edge` metres added all round. */
function arrowSlab(edge: number, thickness: number): THREE.BufferGeometry {
  const outline = new THREE.Shape();
  outline.moveTo(0, 1.6);
  outline.lineTo(1.35, 0.05);
  outline.lineTo(0.52, 0.1);
  outline.lineTo(0.48, -1.4);
  outline.lineTo(0, -1.12);
  outline.lineTo(-0.5, -1.4);
  outline.lineTo(-0.5, 0.1);
  outline.lineTo(-1.3, 0.05);
  outline.closePath();
  const bevel = 0.06;
  // Lying flat and pointing along +z, its middle at the origin.
  return new THREE.ExtrudeGeometry(outline, {
    depth: thickness - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: edge - bevel, bevelSegments: 2,
  }).translate(0, 0, bevel - thickness / 2).rotateX(Math.PI / 2);
}

/**
 * A timber arrow with an iron strap and a glowing edge.
 */
function carvedArrow(glow: THREE.MeshBasicMaterial): THREE.Group {
  const arrow = new THREE.Group();
  const strap = new THREE.BoxGeometry(1.06, 0.32, 0.2).translate(0, 0, -0.75);
  arrow.add(
    new THREE.Mesh(grainAlong(arrowSlab(0, 0.27), 'z', 'x'), timber()),
    new THREE.Mesh(arrowSlab(0.15, 0.17), glow),
    new THREE.Mesh(strap, new THREE.MeshBasicMaterial({ color: IRON })),
  );
  arrow.scale.setScalar(ARROW_SIZE);
  return arrow;
}

/**
 * What the passengers look like on the map while you drive: a tall beam of
 * light and a person at each pick-up, a green beam where your passenger is
 * going, and a timber arrow above the car pointing to where to go next.
 */
export class PassengerMarkers {
  readonly group = new THREE.Group();
  /** How much higher the arrow floats, over something taller than a car (metres). */
  raise = 0;
  private readonly beams: THREE.Mesh[] = [];
  private readonly people: THREE.Mesh[] = [];
  private readonly arrow: THREE.Group;
  /** Holds the arrow tipped towards the camera, so it turns like a compass needle and "behind you" points back at you. */
  private readonly arrowTilt = new THREE.Group();
  /** The arrow's lamplit edge, whose colour says what it points to. */
  private readonly arrowGlow = new THREE.MeshBasicMaterial({ color: PICK_UP });
  private showingDropOff = false;
  private brought: Person | null = null;

  /** `footing` is how high somebody stands at a spot: on the road as it's drawn, or the ground. */
  constructor(private readonly terrain: Terrain, private readonly footing: (x: number, z: number) => number) {
    this.group.name = 'passengers';
    const beamGeometry = new THREE.CylinderGeometry(2.4, 2.4, 45, 20, 1, true).translate(0, 22.5, 0);
    for (let i = 0; i < WAITING; i++) {
      const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({
        color: PICK_UP, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide,
      }));
      beam.renderOrder = 2;
      // Each has their own colours; the beam above already marks them out.
      const look = new THREE.MeshLambertMaterial({ vertexColors: true });
      peopleFinish(look);
      // (Who it is comes when they're first shown.)
      const someone = new THREE.Mesh(undefined, look);
      someone.scale.setScalar(1.3);
      this.beams.push(beam);
      this.people.push(someone);
      this.group.add(beam, someone);
    }
    this.arrow = carvedArrow(this.arrowGlow);
    this.arrowTilt.rotation.order = 'YXZ';
    this.arrowTilt.rotation.x = -0.75;
    this.arrowTilt.add(this.arrow);
    this.group.add(this.arrowTilt);
  }

  /**
   * Puts a beam and a person at each waiting passenger (orange for one in a
   * hurry, yellow otherwise), or one green beam at the drop-off.
   */
  show(waiting: readonly Spot[], dropOff: Spot | null, hurried: ReadonlySet<Spot> = new Set()): void {
    this.showingDropOff = !!dropOff;
    this.bringPeople();
    const spots = dropOff ? [dropOff] : waiting;
    this.beams.forEach((beam, i) => {
      const spot = spots[i];
      beam.visible = !!spot;
      this.people[i].visible = !!spot && !dropOff;
      if (!spot) return;
      const y = this.terrain.heightAt(spot.x, spot.z);
      beam.position.set(spot.x, y, spot.z);
      (beam.material as THREE.MeshBasicMaterial).color.copy(dropOff ? DROP_OFF : hurried.has(spot) ? HURRY : PICK_UP);
      this.people[i].position.set(spot.x + 2.5, this.footing(spot.x + 2.5, spot.z), spot.z);
    });
    this.arrowGlow.color.copy(dropOff ? DROP_OFF : PICK_UP);
  }

  /** Has each passenger wait as one of the townspeople (see `peopleKit.ts`), standing still. */
  private bringPeople(): void {
    const looks = townspeople();
    if (this.brought === looks[0]) return;
    this.brought = looks[0];
    this.people.forEach((someone, i) => { someone.geometry = dressed(looks[i % looks.length]); });
  }

  /**
   * Floats the arrow over the car, pointing at `target` as seen from the camera (hidden
   * when there isn't one, or it's close): orange if it's a passenger in a hurry.
   */
  point(car: THREE.Vector3, camera: THREE.Vector3, target: Spot | null, time: number, hurry = false): void {
    this.arrowGlow.color.copy(this.showingDropOff ? DROP_OFF : hurry ? HURRY : PICK_UP);
    const far = target && Math.hypot(target.x - car.x, target.z - car.z) > 15;
    this.arrow.visible = !!far;
    if (!target || !far) return;
    this.arrowTilt.position.set(car.x, car.y + ARROW_HEIGHT + this.raise + Math.sin(time * 3) * 0.15, car.z);
    const view = Math.atan2(car.x - camera.x, car.z - camera.z);
    this.arrowTilt.rotation.y = view;
    this.arrow.rotation.y = Math.atan2(target.x - car.x, target.z - car.z) - view;
  }
}

/** "650 m" or "1.2 km", for how far there is to go. */
export function distanceWords(metres: number): string {
  return metres < 950 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`;
}
