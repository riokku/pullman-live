import * as THREE from 'three';
import { personGeometry } from '../ambient';
import { loadPeopleLooks } from '../peopleModels';
import type { Terrain } from '../terrain';
import type { Spot } from './passengers';
import { WAITING } from './passengers';

const PICK_UP = new THREE.Color('#ffd23f');
const DROP_OFF = new THREE.Color('#3ddc84');
/** Passengers in a hurry wait under an orange beam. */
const HURRY = new THREE.Color('#ff8a3d');

/**
 * What the passengers look like on the map while you drive: a tall beam of
 * light and a person at each pick-up, a green beam where your passenger is
 * going, and an arrow above the car pointing to where to go next.
 */
export class PassengerMarkers {
  readonly group = new THREE.Group();
  private readonly beams: THREE.Mesh[] = [];
  private readonly people: THREE.Mesh[] = [];
  private readonly arrow: THREE.Group;
  private readonly arrowMaterial = new THREE.MeshBasicMaterial({ color: PICK_UP });
  private showingDropOff = false;

  constructor(private readonly terrain: Terrain) {
    this.group.name = 'passengers';
    const beamGeometry = new THREE.CylinderGeometry(2.4, 2.4, 45, 20, 1, true).translate(0, 22.5, 0);
    const person = personGeometry();
    for (let i = 0; i < WAITING; i++) {
      const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({
        color: PICK_UP, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide,
      }));
      beam.renderOrder = 2;
      const someone = new THREE.Mesh(person, new THREE.MeshLambertMaterial({ color: '#4f6fbf', vertexColors: true }));
      someone.scale.setScalar(1.3);
      this.beams.push(beam);
      this.people.push(someone);
      this.group.add(beam, someone);
    }
    // The people models in place of the simple shape, once they've downloaded: each waits as one of them.
    loadPeopleLooks().then((looks) => {
      if (!looks.length) return;
      this.people.forEach((someone, i) => {
        someone.geometry = looks[i % looks.length];
        // The model has its own colours; the beam above already marks them out.
        (someone.material as THREE.MeshLambertMaterial).color.set('#ffffff');
      });
    }).catch((err: unknown) => console.error('The people models could not load; keeping the simple shapes', err));
    // The arrow: flat, pointing along +z, with its tip tipped up so the chase camera sees its face.
    const outline = new THREE.Shape();
    outline.moveTo(0, 1.6);
    outline.lineTo(1.3, 0.1);
    outline.lineTo(0.5, 0.1);
    outline.lineTo(0.5, -1.4);
    outline.lineTo(-0.5, -1.4);
    outline.lineTo(-0.5, 0.1);
    outline.lineTo(-1.3, 0.1);
    outline.closePath();
    const arrowShape = new THREE.ShapeGeometry(outline).rotateX(Math.PI / 2);
    this.arrowMaterial.side = THREE.DoubleSide;
    this.arrow = new THREE.Group();
    this.arrow.add(new THREE.Mesh(arrowShape, this.arrowMaterial));
    this.arrow.rotation.order = 'YXZ';
    this.arrow.rotation.x = -0.75;
    this.group.add(this.arrow);
  }

  /**
   * Puts a beam and a person at each waiting passenger (orange for one in a
   * hurry, yellow otherwise), or one green beam at the drop-off.
   */
  show(waiting: readonly Spot[], dropOff: Spot | null, hurried: ReadonlySet<Spot> = new Set()): void {
    this.showingDropOff = !!dropOff;
    const spots = dropOff ? [dropOff] : waiting;
    this.beams.forEach((beam, i) => {
      const spot = spots[i];
      beam.visible = !!spot;
      this.people[i].visible = !!spot && !dropOff;
      if (!spot) return;
      const y = this.terrain.heightAt(spot.x, spot.z);
      beam.position.set(spot.x, y, spot.z);
      (beam.material as THREE.MeshBasicMaterial).color.copy(dropOff ? DROP_OFF : hurried.has(spot) ? HURRY : PICK_UP);
      this.people[i].position.set(spot.x + 2.5, y, spot.z);
    });
    this.arrowMaterial.color.copy(dropOff ? DROP_OFF : PICK_UP);
  }

  /**
   * Floats the arrow over the car, pointing at `target` (hidden when there
   * isn't one, or it's close): orange if it's a passenger in a hurry.
   */
  point(car: THREE.Vector3, target: Spot | null, time: number, hurry = false): void {
    this.arrowMaterial.color.copy(this.showingDropOff ? DROP_OFF : hurry ? HURRY : PICK_UP);
    const far = target && Math.hypot(target.x - car.x, target.z - car.z) > 15;
    this.arrow.visible = !!far;
    if (!target || !far) return;
    this.arrow.position.set(car.x, car.y + 4.2 + Math.sin(time * 3) * 0.15, car.z);
    this.arrow.rotation.y = Math.atan2(target.x - car.x, target.z - car.z);
  }
}

/** "650 m" or "1.2 km", for how far there is to go. */
export function distanceWords(metres: number): string {
  return metres < 950 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`;
}
