import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { houseSlots } from './houseKit';
import { paintedFinish } from './storybook';
import type { Driveway } from './driveways';
import type { HouseDoor } from './buildings';

/**
 * Painted garage doors. Where a driveway runs straight up to a house's front wall (there was no
 * room for it beside the house), the house gets a garage door there, but only on a wall with room
 * for one: not crowding the front door or the corner. It takes the place of the window it stands
 * over. See docs/decisions/0056-garage-doors.md.
 */

/** A garage door is this wide (metres)... */
export const GARAGE_DOOR_WIDTH = 2.5;
/** ...or up to this wide, to cover a window it would otherwise cut through. */
export const WIDEST_GARAGE_DOOR = 3;
/** Its top is this far above the house's floor: over the top of the windows' frames. */
export const GARAGE_DOOR_TOP = 2.32;
/** It stands at least this far from the wall's corners (metres)... */
export const FROM_CORNER = 0.4;
/** ...and this far from the front door's frame. */
export const FROM_FRONT_DOOR = 0.4;
/** A window's frame reaches this far either side of its middle, wobble included. */
const WINDOW_REACH = 0.615 + 0.07;
/** The front door's frame reaches this far either side of its middle. */
const FRONT_DOOR_REACH = 0.62 + 0.06;
/** Windows nearer a corner than this aren't built (as in buildHouse). */
const WINDOW_CORNER = 0.8;
/** Where the ground falls away so far that the door would be taller than this, the wall is left as it is. */
const TALLEST = 4;

/**
 * Where along a one-storey house's front wall (`length` metres long) a garage door goes, for a
 * driveway meeting the wall `at` metres along: from and to (metres along the wall), or null where
 * there isn't room. It covers any window it would partly overlap.
 */
export function garageSpan(length: number, at: number): [number, number] | null {
  const { slots, door } = houseSlots(length);
  let from = at - GARAGE_DOOR_WIDTH / 2, to = at + GARAGE_DOOR_WIDTH / 2;
  for (let k = 0; k < slots; k++) {
    const t = ((k + 0.5) * length) / slots;
    if (k === door) {
      if (t + FRONT_DOOR_REACH + FROM_FRONT_DOOR > from && t - FRONT_DOOR_REACH - FROM_FRONT_DOOR < to) return null;
      continue;
    }
    if (t < WINDOW_CORNER || length - t < WINDOW_CORNER) continue;
    if (t + WINDOW_REACH <= from || t - WINDOW_REACH >= to) continue;
    from = Math.min(from, t - WINDOW_REACH);
    to = Math.max(to, t + WINDOW_REACH);
  }
  if (to - from > WIDEST_GARAGE_DOOR || from < FROM_CORNER || to > length - FROM_CORNER) return null;
  return [from, to];
}

/** A garage door: its middle at the foot of the wall, turned so its face looks out along `heading`, from `bottom` up to `top`. */
export interface GarageDoor {
  x: number;
  z: number;
  heading: number;
  width: number;
  bottom: number;
  top: number;
}

/**
 * A garage door for each driveway that runs up to its house's front wall, where that wall is a
 * one-storey house's (it has a front door on it) and there's room.
 */
export function garageDoorPlaces(
  driveways: readonly Driveway[],
  frontDoors: readonly HouseDoor[],
  groundAt: (x: number, z: number) => number,
): GarageDoor[] {
  const places: GarageDoor[] = [];
  for (const way of driveways) {
    if (!way.garageWall) continue;
    const [ax, az, bx, bz] = way.garageWall;
    const length = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / length, uz = (bz - az) / length;
    const nx = -uz, nz = ux;
    const house = frontDoors.find((d) => {
      const along = (d.x - ax) * ux + (d.z - az) * uz;
      return along > 0 && along < length && Math.abs((d.x - ax) * nx + (d.z - az) * nz) < 0.05 && d.nx * nx + d.nz * nz > 0.99;
    });
    if (!house) continue;
    const span = garageSpan(length, (way.x0 - ax) * ux + (way.z0 - az) * uz);
    if (!span) continue;
    const [from, to] = span;
    const middle = (from + to) / 2;
    const x = ax + ux * middle, z = az + uz * middle;
    let bottom = Infinity;
    for (let s = 0; s <= 4; s++) {
      const t = from + ((to - from) * s) / 4;
      bottom = Math.min(bottom, groundAt(ax + ux * t + nx * 0.3, az + uz * t + nz * 0.3));
    }
    bottom -= 0.05;
    const top = house.floor + GARAGE_DOOR_TOP;
    if (top - bottom > TALLEST) continue;
    places.push({ x, z, heading: Math.atan2(nx, nz), width: to - from, bottom, top });
  }
  return places;
}

/** The door's shape is built this tall and wide, then stretched to each door's size. */
const SHAPE_HEIGHT = 2.5;

const TRIM = '#f2ede1';
const PANEL = '#e6dcc6';
const GROOVE = '#bfb399';
const GLASS = '#3d4852';

/**
 * A garage door, its foot at the origin and its face towards +z: a cream door of four sections
 * with a row of little windows along the top one, in a painted frame against the wall.
 */
export function garageDoorShape(): THREE.BufferGeometry {
  const part = new Part();
  const w = GARAGE_DOOR_WIDTH, h = SHAPE_HEIGHT;
  // The frame: the door's whole outline, a little bigger, standing proud of the wall (and of any window it covers).
  part.add(new THREE.BoxGeometry(w + 0.2, h, 0.07).translate(0, h / 2, 0.035), TRIM);
  // The door itself, a little inside the frame's top and sides.
  const door = h - 0.1;
  part.add(new THREE.BoxGeometry(w, door, 0.04).translate(0, door / 2, 0.07), PANEL);
  // The grooves between its four sections.
  for (let k = 1; k < 4; k++) part.add(new THREE.BoxGeometry(w - 0.08, 0.035, 0.012).translate(0, (door * k) / 4, 0.095), GROOVE);
  // Little windows along the top section.
  const panes = 4, pane = (w - 0.4) / panes;
  for (let k = 0; k < panes; k++) {
    part.add(new THREE.BoxGeometry(pane - 0.12, 0.2, 0.012).translate(-w / 2 + 0.2 + (k + 0.5) * pane, door * 0.875, 0.095), GLASS);
  }
  return part.finish(h);
}

/** Every garage door, as one instanced mesh, each stretched to its door's width and height. */
export function buildGarageDoors(places: readonly GarageDoor[]): THREE.InstancedMesh {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const mesh = new THREE.InstancedMesh(garageDoorShape(), material, places.length);
  places.forEach(({ x, z, heading, width, bottom, top }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(
    new THREE.Vector3(x, bottom, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
    new THREE.Vector3(width / GARAGE_DOOR_WIDTH, (top - bottom) / SHAPE_HEIGHT, 1),
  )));
  mesh.name = 'garage-doors';
  return mesh;
}
