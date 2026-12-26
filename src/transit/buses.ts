import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toLocal } from '../area';
import type { TransitData, TransitRoute } from '../data';
import { RibbonBuilder } from '../ribbons';
import type { Terrain } from '../terrain';
import { decodeVehiclePositions, type LiveVehicle } from './gtfsRealtime';
import { Predictions, type Arrival } from './predictions';
import { Schedule, pointAlong, stopsAhead, stopsBetween } from './schedule';
import { ServiceAlerts } from './alerts';
import { planGlide, projectOntoShape, type ShapeLine } from './track';
import { shelterSpots } from './shelters';
import type { StopShapes } from './stopKit';
import { arrivalTag, starMaterial } from './mapMarks';
import { ARROW_HEIGHT, designOf, SIGN, WHEEL, type BusDesign, type BusShape } from './busModel';
import { rolled, turnWheels } from './busWheels';
import { CRIMSON, routeSign, wearWrap, type Painting } from './busWrap';
import type { RoadTops } from '../drive/roadTops';
import { standOnRoad } from './busGround';
import { paintedFinish } from '../storybook';
import { carFinish } from '../trafficCars';
import { busGlows, lightAfterDark } from './busLights';

const POLL_SECONDS = 10;
/** A bus that has moved less than this (metres) is still on the same street, or the same bridge. */
const SAME_ROAD = 25;
/** A live bus further than this from its route line is on a detour. */
const OFF_ROUTE_METRES = 45;
const VEHICLES_URL: string = import.meta.env.VITE_VEHICLES_URL ?? 'api/vehicles';

export type FeedStatus =
  | { mode: 'loading' }
  | { mode: 'live'; buses: number; updated: Date }
  | { mode: 'scheduled'; buses: number };

export interface BusInfo {
  route?: TransitRoute;
  /** the timetable trip the bus is running, when known */
  tripIndex?: number;
  headsign?: string;
  live: boolean;
  label?: string;
  updated?: Date;
  speed?: number;
}

/** How far back a bus's fading trail reaches, in metres. */
const TRAIL_LENGTH = 220;
/** Most points kept along a trail. */
const TRAIL_POINTS = 64;

/**
 * One bus on the map. When it's on its route line it glides along the line
 * (following the streets); otherwise, say on a detour, it glides straight
 * toward its latest reported position.
 */
class Bus {
  readonly object: THREE.Group;
  readonly trail: Trail;
  info: BusInfo;
  private readonly target = new THREE.Vector3();
  private targetHeading = 0;
  /** Which way it faces (0 = north, clockwise). */
  heading = 0;
  private placed = false;
  seen = true;

  // On a route line:
  private shape: ShapeLine | null = null;
  private shapeId = '';
  private distance = 0;
  private targetDistance = 0;
  private speed = 0;

  /** `wheelSpin` is how far its wheels have turned, shared with its model's material. */
  constructor(model: THREE.Group, info: BusInfo, colour: string, readonly wheelSpin: { value: number }, readonly design: BusDesign) {
    this.object = model;
    this.info = info;
    this.trail = new Trail(colour);
  }

  /** Where the bus is along a route line, if it's on one. */
  distanceOn(shapeId: string): number | undefined {
    return this.shape && this.shapeId === shapeId ? this.distance : undefined;
  }

  /** Glide along a route line to `distance`, arriving in about `seconds`. */
  moveAlong(shapeId: string, shape: ShapeLine, distance: number, seconds: number): void {
    const sameLine = this.shape !== null && this.shapeId === shapeId && this.placed;
    const plan = sameLine ? planGlide(this.distance, distance, seconds) : { jump: true, target: distance, speed: 0 };
    this.shape = shape;
    this.shapeId = shapeId;
    if (plan.jump) {
      this.distance = distance;
      this.trail.reset();
      if (!this.placed) this.heading = this.headingAt(distance);
      this.placed = true;
    }
    this.targetDistance = plan.target;
    this.speed = plan.speed;
  }

  /** Glide straight toward a point (used when the bus is off its route line). */
  moveTo(x: number, z: number, heading: number, terrain: Terrain): void {
    this.shape = null;
    this.target.set(x, terrain.heightAt(x, z), z);
    this.targetHeading = heading;
    if (!this.placed) {
      this.object.position.copy(this.target);
      this.heading = heading;
      this.placed = true;
    }
  }

  /** `tops` is the streets as they're drawn, once they're ready to stand on. */
  update(dt: number, terrain: Terrain, camera: THREE.Camera, tops: RoadTops | null = null): void {
    const pos = this.object.position;
    const wasX = pos.x, wasY = pos.y, wasZ = pos.z;
    if (this.shape) {
      this.distance = Math.min(this.targetDistance, this.distance + this.speed * dt);
      const at = pointAlong(this.shape, this.distance);
      pos.set(at.x, 0, at.z);
      this.targetHeading = this.headingAt(this.distance);
    } else {
      const k = 1 - Math.exp(-dt * 1.2);
      // If the bus jumped a long way (e.g. a new trip started), don't slide across town.
      if (pos.distanceTo(this.target) > 400) {
        pos.copy(this.target);
        this.trail.reset();
      } else pos.lerp(this.target, k);
    }
    let diff = this.targetHeading - this.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.heading += diff * Math.min(1, dt * 4);
    // Facing along (sin, -cos) of its heading, its wheels on the street as it's drawn.
    const land = terrain.heightAt(pos.x, pos.z);
    const near = Math.hypot(pos.x - wasX, pos.z - wasZ) < SAME_ROAD ? Math.max(wasY, land) : land;
    pos.y = standOnRoad(tops, (x, z) => terrain.heightAt(x, z), pos.x, pos.z, Math.sin(this.heading), -Math.cos(this.heading), near, this.object.quaternion);
    // Grow when zoomed out so buses stay easy to spot.
    const scale = THREE.MathUtils.clamp(camera.position.distanceTo(pos) / 260, 1, 7);
    this.object.scale.setScalar(scale);
    this.wheelSpin.value = rolled(this.wheelSpin.value, pos.x - wasX, pos.z - wasZ, this.heading, WHEEL * scale);
    this.trail.update(pos, scale, terrain);
    this.trail.mesh.visible = this.object.visible;
  }

  /** Heading along the line (0 = north, clockwise), smoothed over a few metres so corners look natural. */
  private headingAt(distance: number): number {
    const a = pointAlong(this.shape!, distance - 6), b = pointAlong(this.shape!, distance + 6);
    return Math.atan2(b.x - a.x, -(b.z - a.z));
  }
}

/** A fading ribbon behind a bus, showing where it has just been. */
class Trail {
  readonly mesh: THREE.Mesh;
  private readonly colour: THREE.Color;
  private points: THREE.Vector3[] = [];
  private readonly positions = new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 6), 3);
  private readonly colours = new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 8), 4);

  constructor(colour: string) {
    // Lighter than the route line, so it shows up on top of it.
    this.colour = new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.55);
    const geometry = new THREE.BufferGeometry();
    this.positions.setUsage(THREE.DynamicDrawUsage);
    this.colours.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('color', this.colours);
    const indices: number[] = [];
    for (let i = 1; i < TRAIL_POINTS; i++) {
      const v = i * 2;
      indices.push(v - 2, v - 1, v, v - 1, v + 1, v);
    }
    geometry.setIndex(indices);
    geometry.setDrawRange(0, 0);
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.renderOrder = 3;
    this.mesh.frustumCulled = false;
  }

  reset(): void {
    this.points = [];
  }

  update(head: THREE.Vector3, scale: number, terrain: Terrain): void {
    const last = this.points.at(-1);
    if (!last || last.distanceTo(head) > TRAIL_LENGTH / (TRAIL_POINTS - 2)) this.points.push(head.clone());
    else last.copy(head);
    // Keep only the most recent stretch.
    let length = 0;
    for (let i = this.points.length - 1; i > 0; i--) {
      length += this.points[i].distanceTo(this.points[i - 1]);
      if (length > TRAIL_LENGTH) {
        this.points = this.points.slice(i - 1);
        break;
      }
    }
    if (this.points.length > TRAIL_POINTS) this.points = this.points.slice(-TRAIL_POINTS);
    this.rebuild(Math.min(scale, 3) * 2, terrain);
  }

  private rebuild(halfWidth: number, terrain: Terrain): void {
    const pts = this.points;
    const n = pts.length;
    this.mesh.geometry.setDrawRange(0, n < 2 ? 0 : (n - 1) * 6);
    if (n < 2) return;
    const pos = this.positions.array as Float32Array, col = this.colours.array as Float32Array;
    const { r, g, b } = this.colour;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
      let dx = c.x - a.x, dz = c.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      // Faint at the tail, strongest just behind the bus.
      const alpha = 0.8 * (i / (n - 1)) ** 1.4;
      for (let side = 0; side < 2; side++) {
        const s = side === 0 ? 1 : -1;
        const x = pts[i].x - dz * halfWidth * s, z = pts[i].z + dx * halfWidth * s;
        const v = i * 2 + side;
        pos[v * 3] = x; pos[v * 3 + 1] = terrain.heightAt(x, z) + 1.0; pos[v * 3 + 2] = z;
        col[v * 4] = r; col[v * 4 + 1] = g; col[v * 4 + 2] = b; col[v * 4 + 3] = alpha;
      }
    }
    this.positions.needsUpdate = true;
    this.colours.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

const STOP_COLOUR = new THREE.Color('#2f6fd6');
const ALERT_STOP_COLOUR = new THREE.Color('#f0a020');

/** Works out the shape of each route's coloured line. */
export function routeLines(data: Pick<TransitData, 'routes' | 'trips' | 'shapes'>, terrain: Terrain): { route: string; geometry: THREE.BufferGeometry }[] {
  const shapesByRoute = new Map<string, Set<string>>();
  for (const t of data.trips) {
    if (!shapesByRoute.has(t.route)) shapesByRoute.set(t.route, new Set());
    shapesByRoute.get(t.route)!.add(t.shape);
  }
  let lift = 0.5;
  return data.routes.flatMap((route) => {
    const shapes = shapesByRoute.get(route.id);
    if (!shapes) return [];
    const ribbons = new RibbonBuilder(terrain);
    const colour = new THREE.Color(route.color);
    for (const id of shapes) {
      const shape = data.shapes[id];
      if (shape) ribbons.add(shape.p, 2.4, colour, lift);
    }
    lift += 0.04; // so overlapping routes don't flicker
    return [{ route: route.id, geometry: ribbons.geometry() }];
  });
}

/** Bus routes drawn on the streets, bus stops, and the buses themselves (live when possible). */
export class BusLayer {
  readonly group = new THREE.Group();
  /** Each stop's sign (its panel, once the models load), coloured blue, or amber when an alert names the stop. */
  readonly stopMesh: THREE.InstancedMesh;
  /** The rest of each stop's sign (its pole and the white bus on it), once the models load. */
  readonly stopDetails: THREE.InstancedMesh;
  /** Shelters at the busiest stops, once the models load. */
  private shelters: THREE.InstancedMesh | null = null;
  status: FeedStatus = { mode: 'loading' };
  onStatus?: (status: FeedStatus) => void;
  /** Called with each new bus on the map, so the street lamps can shine on it too. */
  onNewBus?: (bus: THREE.Object3D) => void;

  readonly data: TransitData;
  readonly schedule: Schedule;
  readonly predictions: Predictions;
  readonly alerts: ServiceAlerts;
  private readonly terrain: Terrain;
  private readonly routeById = new Map<string, TransitRoute>();
  private readonly tripById = new Map<string, number>();
  private readonly routeMeshes = new Map<string, THREE.Mesh>();
  /** The coloured route lines, together, so the driving game can hide them all at once. */
  private readonly routeLineRoot = new THREE.Group();
  private linesShown = true;
  private focusedRoute: string | null = null;
  private readonly buses = new Map<string, Bus>();
  private readonly busRoot = new THREE.Group();
  private readonly trailRoot = new THREE.Group();
  private liveFailures = 0;
  /** stops named in a service alert: drawn amber and a little bigger */
  private alertStops = new Set<number>();
  /** stops saved in "My stops": a gold star floats over each */
  private readonly savedStars = new Map<number, THREE.Sprite>();
  private readonly starRoot = new THREE.Group();
  /** "4 min" tags over the buses on their way to the stop whose card is open */
  private readonly arrivalTags = new Map<Bus, THREE.Sprite>();
  private readonly tagRoot = new THREE.Group();
  private scheduleTimer = 0;
  /** The Blender bus, once it has downloaded (until then, the simple stand-in). */
  private busLooks: BusLooks | null = null;
  private roadTops: RoadTops | null = null;

  /** `lines`: the routes' lines, if they've been worked out already (see `routeLines`). */
  constructor(data: TransitData, terrain: Terrain, lines = routeLines(data, terrain)) {
    this.data = data;
    this.terrain = terrain;
    this.schedule = new Schedule(data);
    this.predictions = new Predictions(data, this.schedule);
    this.alerts = new ServiceAlerts(data);
    for (const r of data.routes) this.routeById.set(r.id, r);
    data.trips.forEach((t, i) => this.tripById.set(t.id, i));
    this.group.name = 'buses';
    this.drawRouteLines(lines);
    this.stopMesh = this.buildStops();
    this.stopDetails = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), this.data.stops.length);
    this.stopDetails.name = 'stop-details';
    this.stopDetails.count = 0;
    this.scaleStops(null);
    this.starRoot.name = 'saved-stops';
    this.tagRoot.name = 'arrival-tags';
    this.routeLineRoot.name = 'route-lines';
    this.group.add(this.routeLineRoot, this.stopMesh, this.stopDetails, this.trailRoot, this.busRoot, this.starRoot, this.tagRoot);
  }

  /**
   * Shows or hides what only belongs on the live map: the route lines, saved-stop stars and arrival
   * tags. The buses, stop signs and shelters stay, as they're really there.
   */
  showMapMarks(shown: boolean): void {
    this.routeLineRoot.visible = this.starRoot.visible = this.tagRoot.visible = shown;
  }

  get routes(): TransitRoute[] {
    return this.data.routes.filter((r) => this.routeMeshes.has(r.id));
  }

  /** Highlights one route (or all, with null): others fade back. */
  focusRoute(routeId: string | null): void {
    this.focusedRoute = routeId;
    for (const [id, mesh] of this.routeMeshes) {
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = routeId === null || routeId === id ? 0.92 : 0.12;
      mesh.renderOrder = routeId === id ? 2 : 1;
    }
    this.showLines();
    for (const bus of this.buses.values()) {
      bus.object.visible = routeId === null || bus.info.route?.id === routeId;
    }
  }

  /** Whether the coloured route lines are drawn. */
  get routeLinesShown(): boolean {
    return this.linesShown;
  }

  /**
   * Shows or hides the coloured route lines. Buses and stops stay either way. With the lines
   * hidden, a route picked on its own (its chip, a search or a link) still shows its line.
   */
  showRouteLines(shown: boolean): void {
    this.linesShown = shown;
    this.showLines();
  }

  private showLines(): void {
    for (const [id, mesh] of this.routeMeshes) mesh.visible = this.linesShown || this.focusedRoute === id;
  }

  start(): void {
    this.alerts.start();
    void this.poll();
    // Don't ask for bus positions while the map is in a background tab.
    setInterval(() => { if (!document.hidden) void this.poll(); }, POLL_SECONDS * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.poll(); });
  }

  update(dt: number, camera: THREE.Camera): void {
    if (this.status.mode === 'scheduled') {
      this.scheduleTimer -= dt;
      if (this.scheduleTimer <= 0) {
        this.placeScheduledBuses();
        this.scheduleTimer = 1;
      }
    }
    for (const bus of this.buses.values()) bus.update(dt, this.terrain, camera, this.roadTops);
    this.scaleStops(camera);
    for (const [bus, tag] of this.arrivalTags) {
      // Just over the roof, which grows with the bus as the view pulls back.
      tag.position.copy(bus.object.position);
      tag.position.y += 3.6 * bus.object.scale.y;
      tag.visible = bus.object.visible;
    }
  }

  /** The bus a clicked object belongs to, if any. */
  busFor(object: THREE.Object3D): BusInfo | undefined {
    for (const bus of this.buses.values()) {
      let o: THREE.Object3D | null = object;
      while (o) {
        if (o === bus.object) return bus.info;
        o = o.parent;
      }
    }
    return undefined;
  }

  /** How far along its trip's route line a bus is right now, if it's on the line. */
  distanceAlong(object: THREE.Object3D): number | undefined {
    for (const bus of this.buses.values()) {
      if (bus.object !== object || bus.info.tripIndex === undefined) continue;
      return bus.distanceOn(this.data.trips[bus.info.tripIndex].shape);
    }
    return undefined;
  }

  /**
   * The stops a bus will reach next on its trip, with when it gets to each
   * (live where Pullman Transit has predictions). Empty when its trip isn't known
   * or it's finishing its run.
   */
  nextStops(object: THREE.Object3D, count: number): { stopIndex: number; arrival: Arrival }[] {
    const tripIndex = this.busFor(object)?.tripIndex;
    if (tripIndex === undefined) return [];
    const times = this.data.trips[tripIndex].times;
    const distance = this.distanceAlong(object);
    const byPlace = distance !== undefined ? stopsAhead(times, distance, count) : null;
    // Off its route line, or no distances in the timetable: go by the clock instead.
    const ahead = byPlace ?? times.map((_, i) => i)
      .filter((i) => this.predictions.forTripStop(tripIndex, i).secondsAway > -30)
      .slice(0, count);
    return ahead.map((timeIndex) => ({ stopIndex: times[timeIndex][0], arrival: this.predictions.forTripStop(tripIndex, timeIndex) }));
  }

  /**
   * How many stops the bus on a trip still calls at before reaching a stop
   * (0: it's the next one), or null when that bus isn't out yet, is already
   * there, or its place on the line isn't known.
   */
  stopsAway(tripIndex: number, stopIndex: number, scheduled: number): number | null {
    const bus = [...this.buses.values()].find((b) => b.info.tripIndex === tripIndex);
    if (!bus) return null;
    const trip = this.data.trips[tripIndex];
    const timeIndex = trip.times.findIndex(([stop, seconds]) => stop === stopIndex && seconds === scheduled);
    if (timeIndex < 0) return null;
    const distance = bus.distanceOn(trip.shape);
    return distance === undefined ? null : stopsBetween(trip.times, distance, timeIndex);
  }

  /** The bus out on the road running a trip, if there is one. */
  busObjectForTrip(tripIndex: number): THREE.Object3D | undefined {
    return [...this.buses.values()].find((b) => b.info.tripIndex === tripIndex)?.object;
  }

  get busObjects(): THREE.Object3D[] {
    return [...this.buses.values()].filter((b) => b.object.visible).map((b) => b.object);
  }

  routesAtStop(stopIndex: number): TransitRoute[] {
    const ids = new Set<string>();
    for (const trip of this.data.trips) if (trip.times.some(([s]) => s === stopIndex)) ids.add(trip.route);
    return [...ids].map((id) => this.routeById.get(id)!).filter(Boolean);
  }

  routeOfTrip(tripIndex: number): TransitRoute | undefined {
    return this.routeById.get(this.data.trips[tripIndex].route);
  }

  private async poll(): Promise<void> {
    try {
      const res = await fetch(VEHICLES_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`vehicle feed ${res.status}`);
      const vehicles = decodeVehiclePositions(new Uint8Array(await res.arrayBuffer()));
      this.liveFailures = 0;
      this.placeLiveBuses(vehicles);
      this.setStatus({ mode: 'live', buses: vehicles.length, updated: new Date() });
    } catch (err) {
      this.liveFailures++;
      // One hiccup is fine; after two in a row, fall back to the timetable.
      if (this.liveFailures >= 2 || this.status.mode !== 'live') {
        if (this.status.mode !== 'scheduled') {
          console.info('Live bus feed unavailable, showing timetable positions instead.', err);
          this.clearBuses();
          this.setStatus({ mode: 'scheduled', buses: 0 });
          this.scheduleTimer = 0;
        }
      }
    }
  }

  private setStatus(status: FeedStatus): void {
    this.status = status;
    this.onStatus?.(status);
  }

  private placeLiveBuses(vehicles: LiveVehicle[]): void {
    for (const bus of this.buses.values()) bus.seen = false;
    for (const v of vehicles) {
      const tripIndex = v.tripId !== undefined ? this.tripById.get(v.tripId) : undefined;
      const trip = tripIndex !== undefined ? this.data.trips[tripIndex] : undefined;
      const route = this.routeById.get(v.routeId ?? trip?.route ?? '');
      const bus = this.busFor_(`live:${v.vehicleId}`, route, designOf(v.label));
      bus.info = {
        route, tripIndex, headsign: trip?.headsign, live: true, label: v.label,
        updated: v.timestamp ? new Date(v.timestamp * 1000) : new Date(), speed: v.speed,
      };
      const p = toLocal(v.lat, v.lon);
      const shape = trip ? this.data.shapes[trip.shape] : undefined;
      const onLine = shape ? projectOntoShape(shape, p.x, p.z, bus.distanceOn(trip!.shape)) : undefined;
      if (shape && onLine && onLine.offset < OFF_ROUTE_METRES) {
        // Arrive just after the next report is due, so the bus keeps moving rather than stopping and starting.
        bus.moveAlong(trip!.shape, shape, onLine.distance, POLL_SECONDS * 1.15);
      } else {
        // No route line, or the bus is off it (a detour): head straight for the reported spot.
        const heading = v.bearing !== undefined ? (v.bearing * Math.PI) / 180 : bus.heading;
        bus.moveTo(p.x, p.z, heading, this.terrain);
      }
      bus.seen = true;
    }
    this.removeUnseen();
  }

  private placeScheduledBuses(): void {
    for (const bus of this.buses.values()) bus.seen = false;
    let count = 0;
    for (const { tripIndex, distance } of this.schedule.busesAt()) {
      const trip = this.data.trips[tripIndex];
      const shape = this.data.shapes[trip.shape];
      if (!shape) continue;
      const route = this.routeById.get(trip.route);
      const bus = this.busFor_(`block:${trip.block}`, route);
      bus.info = { route, tripIndex, headsign: trip.headsign, live: false };
      bus.moveAlong(trip.shape, shape, distance, 1.1);
      bus.seen = true;
      count++;
    }
    this.removeUnseen();
    if (this.status.mode === 'scheduled' && this.status.buses !== count) this.setStatus({ mode: 'scheduled', buses: count });
  }

  private busFor_(key: string, route?: TransitRoute, design: BusDesign = 'cougar'): Bus {
    let bus = this.buses.get(key);
    if (!bus || bus.info.route?.id !== route?.id || bus.design !== design) {
      if (bus) this.removeBus(key, bus);
      const colour = route?.color ?? GREY_BUS;
      const wheelSpin = { value: 0 };
      bus = new Bus(busModel(route, this.busLooks?.[design] ?? null, wheelSpin), { route, live: false }, colour, wheelSpin, design);
      this.buses.set(key, bus);
      this.busRoot.add(bus.object);
      this.trailRoot.add(bus.trail.mesh);
      this.onNewBus?.(bus.object);
    }
    return bus;
  }

  private removeUnseen(): void {
    for (const [key, bus] of this.buses) if (!bus.seen) this.removeBus(key, bus);
  }

  private clearBuses(): void {
    for (const [key, bus] of this.buses) this.removeBus(key, bus);
  }

  /** Stands the buses on the streets as they're drawn, which float a little above the land. */
  rideOn(tops: RoadTops): void {
    this.roadTops = tops;
  }

  /** Draws every bus, now and from now on, with the storybook bus, in its own design, in place of the stand-in. */
  useModel(looks: BusLooks): void {
    this.busLooks = looks;
    for (const bus of this.buses.values()) {
      disposeMaterials(bus.object);
      bus.object.clear();
      bus.object.add(...busModel(bus.info.route, looks[bus.design], bus.wheelSpin).children);
      this.onNewBus?.(bus.object);
    }
  }

  private removeBus(key: string, bus: Bus): void {
    const tag = this.arrivalTags.get(bus);
    if (tag) {
      this.removeTag(tag);
      this.arrivalTags.delete(bus);
    }
    this.busRoot.remove(bus.object);
    this.trailRoot.remove(bus.trail.mesh);
    bus.trail.dispose();
    disposeMaterials(bus.object);
    this.buses.delete(key);
  }

  /** True while a bus is still on the map (buses leave when they finish their run). */
  isOnMap(object: THREE.Object3D): boolean {
    return object.parent === this.busRoot;
  }

  /** How many buses are on the map for a route right now. */
  busCountOn(routeId: string): number {
    let count = 0;
    for (const bus of this.buses.values()) if (bus.info.route?.id === routeId) count++;
    return count;
  }

  /** The buses out on a route right now. */
  busesOn(routeId: string): THREE.Object3D[] {
    return [...this.buses.values()].filter((bus) => bus.info.route?.id === routeId).map((bus) => bus.object);
  }

  /** The whole bus that a tapped part (its roof, a wheel…) belongs to. */
  busObjectOf(part: THREE.Object3D): THREE.Object3D | undefined {
    let o: THREE.Object3D | null = part;
    while (o && o.parent !== this.busRoot) o = o.parent;
    return o ?? undefined;
  }

  private drawRouteLines(lines: ReturnType<typeof routeLines>): void {
    for (const { route, geometry } of lines) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }));
      mesh.name = `route:${route}`;
      mesh.renderOrder = 1;
      this.routeMeshes.set(route, mesh);
      this.routeLineRoot.add(mesh);
    }
  }

  private buildStops(): THREE.InstancedMesh {
    const pole = new THREE.CylinderGeometry(0.08, 0.08, 3, 5).translate(0, 1.5, 0);
    const sign = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 12).rotateX(Math.PI / 2).translate(0, 3.1, 0);
    const geometry = mergeGeometries([pole, sign])!;
    const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const mesh = new THREE.InstancedMesh(geometry, material, this.data.stops.length);
    mesh.name = 'stops';
    for (let i = 0; i < this.data.stops.length; i++) mesh.setColorAt(i, STOP_COLOUR);
    return mesh;
  }

  private removeTag(tag: THREE.Sprite): void {
    this.tagRoot.remove(tag);
    tag.material.map?.dispose();
    tag.material.dispose();
  }

  /** Paints stops named in a service alert amber, and the rest blue. */
  markAlertStops(stops: Set<number>): void {
    this.alertStops = stops;
    for (let i = 0; i < this.data.stops.length; i++) this.stopMesh.setColorAt(i, stops.has(i) ? ALERT_STOP_COLOUR : STOP_COLOUR);
    this.stopMesh.instanceColor!.needsUpdate = true;
  }

  /**
   * Tags the buses on their way to a stop with when they get there. Each bus is
   * matched by its block (its day's run of trips), so a bus still finishing an
   * earlier trip is tagged too. Pass an empty list to clear the tags.
   */
  tagArrivals(arrivals: { tripIndex: number; text: string }[]): void {
    for (const tag of this.arrivalTags.values()) this.removeTag(tag);
    this.arrivalTags.clear();
    for (const { tripIndex, text } of arrivals) {
      const block = this.data.trips[tripIndex].block;
      const bus = [...this.buses.values()].find((b) =>
        b.info.tripIndex !== undefined && this.data.trips[b.info.tripIndex].block === block && !this.arrivalTags.has(b));
      if (!bus) continue;
      const tag = arrivalTag(text, bus.info.route?.color ?? '#555');
      this.arrivalTags.set(bus, tag);
      this.tagRoot.add(tag);
    }
  }

  /** Puts a gold star over each saved stop (and takes it off unsaved ones). */
  markSavedStops(stops: Set<number>): void {
    for (const [index, star] of this.savedStars) {
      if (stops.has(index)) continue;
      this.starRoot.remove(star);
      this.savedStars.delete(index);
    }
    for (const index of stops) {
      if (this.savedStars.has(index)) continue;
      const star = new THREE.Sprite(starMaterial());
      star.center.set(0.5, 0);
      star.scale.setScalar(STAR_SIZE);
      star.renderOrder = 2;
      this.savedStars.set(index, star);
      this.starRoot.add(star);
    }
    this.scaleStops(this.lastCamera);
  }

  private lastCamera: THREE.Camera | null = null;

  private scaleStops(camera: THREE.Camera | null): void {
    this.lastCamera = camera;
    const mesh = this.stopMesh as THREE.InstancedMesh | undefined;
    if (!mesh) return;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    this.data.stops.forEach((stop, i) => {
      p.set(stop.x, this.terrain.heightAt(stop.x, stop.z), stop.z);
      const scale = (camera ? THREE.MathUtils.clamp(camera.position.distanceTo(p) / 220, 1, 4) : 1) * (this.alertStops.has(i) ? 1.6 : 1);
      if (camera) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.position.x - p.x, camera.position.z - p.z));
      mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(scale)));
      if (this.stopDetails.count) this.stopDetails.setMatrixAt(i, m);
      const star = this.savedStars.get(i);
      if (star) {
        // Just above the stop's round sign; the star stays the same size on screen at any zoom.
        star.position.set(p.x, p.y + 3.8 * scale, p.z);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (this.stopDetails.count) {
      this.stopDetails.instanceMatrix.needsUpdate = true;
      this.stopDetails.computeBoundingSphere();
    }
  }

  /**
   * Draws the stops with the storybook sign (see `stopKit.ts`) in place of the simple signs, and
   * puts shelters at the busiest stops.
   */
  useStopModels(shapes: StopShapes): void {
    this.stopMesh.geometry.dispose();
    this.stopMesh.geometry = shapes.panel;
    (this.stopMesh.material as THREE.MeshLambertMaterial).flatShading = true;
    (this.stopMesh.material as THREE.MeshLambertMaterial).needsUpdate = true;
    this.stopDetails.geometry.dispose();
    this.stopDetails.geometry = shapes.sign;
    this.stopDetails.count = this.data.stops.length;
    this.scaleStops(this.lastCamera);

    const spots = shelterSpots(this.data);
    const shelterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(shelterMaterial);
    const shelters = new THREE.InstancedMesh(shapes.shelter, shelterMaterial, spots.length);
    shelters.name = 'shelters';
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    spots.forEach((spot, i) => {
      // A little into the ground, so it stands on slopes.
      const at = new THREE.Vector3(spot.x, this.terrain.heightAt(spot.x, spot.z) - 0.1, spot.z);
      shelters.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(up, spot.facing), one));
    });
    shelters.computeBoundingSphere();
    if (this.shelters) {
      this.group.remove(this.shelters);
      this.shelters.dispose();
    }
    this.shelters = shelters;
    this.group.add(shelters);
  }
}

/** A bus whose route isn't known. */
const GREY_BUS = '#8a8f99';

/** The bus's shapes, and the painting they wear. */
type BusLook = BusShape & { wrap: Painting };
export type BusLooks = Record<BusDesign, BusLook>;

/**
 * A bus in one of the real buses' designs, its route's name on the sign, with an arrow in the route's
 * colour on the roof showing which way it's going, even from far away. Its wheels turn by `wheelSpin`. It's the storybook bus once that's built, and a
 * simple stand-in (body, dark windows, white roof) until then.
 */
function busModel(route: TransitRoute | undefined, shape: BusLook | null, wheelSpin: { value: number }): THREE.Group {
  const colour = route?.color ?? GREY_BUS;
  const group = new THREE.Group();
  const arrow = new THREE.Shape([new THREE.Vector2(0, 4.2), new THREE.Vector2(-1.05, 1.4), new THREE.Vector2(0, 2.2), new THREE.Vector2(1.05, 1.4)]);
  if (shape) {
    // The geometry is shared by every bus; only the materials are their own.
    // The livery's vertex colours are the painted light, tinting the painting (see `busModel.ts`).
    const livery = new THREE.MeshLambertMaterial({ vertexColors: true });
    const rest = new THREE.MeshLambertMaterial({ vertexColors: true });
    // (The latest change is painted first: the picture, then the brush strokes over it.)
    carFinish(livery);
    wearWrap(livery, shape.wrap, false);
    lightAfterDark(rest);
    turnWheels(rest, wheelSpin);
    carFinish(rest);
    wearWrap(rest, shape.wrap, true);
    group.add(
      new THREE.Mesh(shape.livery, livery),
      new THREE.Mesh(shape.rest, rest),
      busGlows(),
      routeSign(route?.short ?? 'Pullman', SIGN),
      new THREE.Mesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2).translate(0, ARROW_HEIGHT, 0), new THREE.MeshBasicMaterial({ color: colour })),
    );
    return group;
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 11).translate(0, 1.6, 0), new THREE.MeshLambertMaterial({ color: CRIMSON }));
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.9, 10.2).translate(0, 2.1, 0), new THREE.MeshLambertMaterial({ color: '#2b3440' }));
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 0.1).translate(0, 2.05, -5.52), new THREE.MeshLambertMaterial({ color: '#2b3440' }));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 10.6).translate(0, 2.92, 0), new THREE.MeshLambertMaterial({ color: '#f4f4f2' }));
  const wheelGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2.7, 10).rotateZ(Math.PI / 2);
  const wheelMaterial = new THREE.MeshLambertMaterial({ color: '#25272b' });
  for (const z of [-3.6, 3.4]) group.add(new THREE.Mesh(wheelGeometry.clone().translate(0, 0.5, z), wheelMaterial));
  const chevron = new THREE.Mesh(
    new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2).translate(0, 3.06, 0),
    new THREE.MeshBasicMaterial({ color: colour }),
  );
  group.add(body, windows, windscreen, roof, chevron);
  return group;
}

/** Frees a bus's own materials (the model's geometry is shared by every bus, and its sign by those on its route). */
function disposeMaterials(object: THREE.Object3D): void {
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.shared) return;
    (mesh.material as THREE.Material).dispose();
  });
}

/** Star size as a share of the view's height (about 30 pixels on a laptop screen). */
const STAR_SIZE = 0.035;
