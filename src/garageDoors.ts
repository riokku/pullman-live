import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { houseSlots } from './houseKit';
import { distanceToSegment } from './lines';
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
/** Under low eaves a garage door is shorter, but never shorter than this: then there's none. */
const SHORTEST = 1.9;

/**
 * Where along a one-storey house's front wall (`length` metres long) a garage door goes, for a
 * driveway meeting the wall `at` metres along: from and to (metres along the wall), or null where
 * there isn't room. It covers any window it would partly overlap. A wall without the front door on it
 * (`hasDoor` false) has a window in the door's place.
 */
export function garageSpan(length: number, at: number, hasDoor = true): [number, number] | null {
  const { slots, door } = houseSlots(length);
  let from = at - GARAGE_DOOR_WIDTH / 2, to = at + GARAGE_DOOR_WIDTH / 2;
  for (let k = 0; k < slots; k++) {
    const t = ((k + 0.5) * length) / slots;
    if (hasDoor && k === door) {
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

/** A driveway at least this wide has two garage doors side by side, where there's room. */
const DOUBLE_FROM = 5;
/** A garage door may stand this far off the edge of its traced driveway (our front doors aren't always just where the real ones are). */
const ASIDE = 0.6;
/** The two stand this far apart, middle to middle (metres). */
const DOUBLE_APART = 3.1;

/** The garage doors for a driveway of this width: two side by side for a wide one, else one, else none. */
function garageSpans(length: number, at: number, hasDoor: boolean, width = 0): [number, number][] {
  if (width >= DOUBLE_FROM) {
    // Nudged along to fit between the wall's corners.
    const reach = (DOUBLE_APART + GARAGE_DOOR_WIDTH) / 2 + FROM_CORNER;
    const middle = Math.max(reach, Math.min(length - reach, at));
    const left = garageSpan(length, middle - DOUBLE_APART / 2, hasDoor), right = garageSpan(length, middle + DOUBLE_APART / 2, hasDoor);
    if (left && right && right[0] - left[1] > 0.15) return [left, right];
  }
  const furthest = Math.max(0, (width - GARAGE_DOOR_WIDTH) / 2) + ASIDE;
  if (width) {
    // Square over a window it would touch, so no shutter is left poking out beside it.
    const { slots, door } = houseSlots(length);
    for (let k = 0; k < slots; k++) {
      const t = ((k + 0.5) * length) / slots;
      const over = (hasDoor && k === door) || Math.abs(t - at) > furthest ? null : garageSpan(length, t, hasDoor);
      if (over) return [over];
    }
  }
  // One, on the driveway's middle, or as near it as there's room while still on a wide driveway.
  for (let off = 0; off <= furthest; off += 0.1) {
    const one = garageSpan(length, at + off, hasDoor) ?? garageSpan(length, at - off, hasDoor);
    if (one) return [one];
    if (!width) break;
  }
  return [];
}

/** A traced driveway's garage smaller than this (square metres) is a garage by itself, not a house: its door can take the front door's place. */
const SMALL_GARAGE = 75;
/** The widest door a garage by itself has (metres). */
const WIDEST_DOUBLE = 4.9;

/** A door across the front of a garage that stands by itself, over the whole of any window it would cut through. */
function wholeFront(length: number, hasDoor: boolean): [number, number] {
  const half = Math.min(WIDEST_DOUBLE, length - FROM_CORNER * 2) / 2;
  let from = length / 2 - half, to = length / 2 + half;
  const { slots, door } = houseSlots(length);
  for (let k = 0; k < slots; k++) {
    const t = ((k + 0.5) * length) / slots, reach = hasDoor && k === door ? FRONT_DOOR_REACH : WINDOW_REACH;
    if (t + reach <= from || t - reach >= to) continue;
    from = Math.max(FROM_CORNER / 2, Math.min(from, t - reach));
    to = Math.min(length - FROM_CORNER / 2, Math.max(to, t + reach));
  }
  return [from, to];
}

function footprintArea(ring: readonly (readonly [number, number])[]): number {
  return Math.abs(ring.reduce((sum, [x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length];
    return sum + x0 * z1 - x1 * z0;
  }, 0)) / 2;
}

/** Whether a garage door stands where this door or window is. */
export function garageCovers(g: GarageDoor, at: { x: number; z: number; nx: number; nz: number }): boolean {
  const nx = Math.sin(g.heading), nz = Math.cos(g.heading), dx = at.x - g.x, dz = at.z - g.z;
  // Nearly every one is nowhere near: quickly ruled out.
  if (Math.abs(dx) + Math.abs(dz) > g.width + 1) return false;
  return at.nx * nx + at.nz * nz > 0.99 && Math.abs(dx * nx + dz * nz) < 0.1 && Math.abs(dx * nz - dz * nx) < g.width / 2;
}

/** No house is wider than this (metres). */
const WIDEST_HOUSE = 150;

/** Whether a front door is on one of an outline's walls. */
function onOutline(door: HouseDoor, ring: readonly (readonly [number, number])[]): boolean {
  // Nearly every one is nowhere near: quickly ruled out.
  if (Math.abs(door.x - ring[0][0]) > WIDEST_HOUSE || Math.abs(door.z - ring[0][1]) > WIDEST_HOUSE) return false;
  return ring.some(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length];
    return distanceToSegment(door.x, door.z, x0, z0, x1, z1) < 0.05;
  });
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
    // A traced driveway's garage may be round the side from the front door.
    const ring = way.garageHouse, home = house ?? (ring && frontDoors.find((d) => onOutline(d, ring)));
    if (!home) continue;
    const at = (way.x0 - ax) * ux + (way.z0 - az) * uz;
    const spans = garageSpans(length, at, !!house, way.width);
    if (!spans.length && ring && length > 3.2 && footprintArea(ring) < SMALL_GARAGE) spans.push(wholeFront(length, !!house));
    for (const [from, to] of spans) {
      const middle = (from + to) / 2;
      const x = ax + ux * middle, z = az + uz * middle;
      let bottom = Infinity, roof = Infinity;
      for (let s = 0; s <= 4; s++) {
        const t = from + ((to - from) * s) / 4;
        bottom = Math.min(bottom, groundAt(ax + ux * t + nx * 0.3, az + uz * t + nz * 0.3));
        if (home.wallTop) roof = Math.min(roof, home.wallTop(ax + ux * t, az + uz * t) ?? -Infinity);
      }
      bottom -= 0.05;
      const top = Math.min(home.floor + GARAGE_DOOR_TOP, roof);
      if (top - bottom > TALLEST || top - bottom < SHORTEST) continue;
      places.push({ x, z, heading: Math.atan2(nx, nz), width: to - from, bottom, top });
    }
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

/** A garage door from far away: just its frame and the door in it. */
export function farGarageDoorShape(): THREE.BufferGeometry {
  const part = new Part(), w = GARAGE_DOOR_WIDTH, h = SHAPE_HEIGHT;
  part.add(new THREE.PlaneGeometry(w + 0.2, h).translate(0, h / 2, 0.07), TRIM);
  part.add(new THREE.PlaneGeometry(w, h - 0.1).translate(0, (h - 0.1) / 2, 0.1), PANEL);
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
