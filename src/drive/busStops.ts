import * as THREE from 'three';
import { dressed, peopleFinish, townspeople, type Person } from '../peopleKit';
import { RibbonBuilder } from '../ribbons';
import type { Terrain } from '../terrain';
import type { BusRoute, RunStop } from './busRun';

/** Somewhere to pull up, facing `heading`, and the middle of the people waiting there. */
export type PullUp = Pick<RunStop, 'x' | 'z' | 'waitX' | 'waitZ' | 'heading'>;

/** At most this many people wait at a stop. */
const MOST_WAITING = 4;
/** They stand this far apart (metres). */
const APART = 1.1;
const NEXT_STOP = new THREE.Color('#ffd23f');

/** What you see while driving a bus or on an errand: the way's line on the road, a beam where to pull up, and people waiting there. */
export class BusStopMarks {
  readonly group = new THREE.Group();
  private readonly beam: THREE.Mesh;
  private readonly people: THREE.Mesh[];
  private brought: Person | null = null;

  constructor(route: Pick<BusRoute, 'line' | 'colour'>, private readonly terrain: Terrain, private readonly footing: (x: number, z: number) => number) {
    this.group.name = 'bus-run';
    const ribbon = new RibbonBuilder(terrain);
    // As high over the ground as the live map's route lines, so the road never shows through.
    ribbon.add(route.line.p, 0.9, new THREE.Color(route.colour), 0.5);
    const line = ribbon.build(new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    line.renderOrder = 1;
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 45, 20, 1, true).translate(0, 22.5, 0),
      new THREE.MeshBasicMaterial({ color: NEXT_STOP, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.beam.renderOrder = 2;
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    peopleFinish(paint);
    this.people = Array.from({ length: MOST_WAITING }, () => new THREE.Mesh(undefined, paint));
    this.group.add(line, this.beam, ...this.people);
  }

  /** Marks `stop` as the next one, with `waiting` people at it (nothing at all without a stop). */
  show(stop: PullUp | null, waiting: number): void {
    this.beam.visible = !!stop;
    // (Plain figures, until the townspeople have downloaded.)
    const looks = townspeople();
    if (this.brought !== looks[0]) { this.brought = looks[0]; this.people.forEach((someone, i) => { someone.geometry = dressed(looks[i % looks.length]); }); }
    this.people.forEach((person, i) => { person.visible = !!stop && i < waiting; });
    if (!stop) return;
    this.beam.position.set(stop.x, this.terrain.heightAt(stop.x, stop.z), stop.z);
    // In a row along the kerb, facing the road.
    const alongX = Math.sin(stop.heading), alongZ = Math.cos(stop.heading);
    this.people.forEach((person, i) => {
      const along = (i - (waiting - 1) / 2) * APART;
      const x = stop.waitX + alongX * along, z = stop.waitZ + alongZ * along;
      person.position.set(x, this.footing(x, z), z);
      person.rotation.y = stop.heading + Math.PI / 2;
    });
  }
}
