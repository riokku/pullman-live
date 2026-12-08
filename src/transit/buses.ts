import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toLocal } from '../area';
import type { TransitData, TransitRoute } from '../data';
import { RibbonBuilder } from '../ribbons';
import type { Terrain } from '../terrain';
import { decodeVehiclePositions, type LiveVehicle } from './gtfsRealtime';
import { Predictions } from './predictions';
import { Schedule, pointAlong } from './schedule';
import { ServiceAlerts } from './alerts';

const POLL_SECONDS = 10;
const VEHICLES_URL: string = import.meta.env.VITE_VEHICLES_URL ?? 'api/vehicles';

export type FeedStatus =
  | { mode: 'loading' }
  | { mode: 'live'; buses: number; updated: Date }
  | { mode: 'scheduled'; buses: number };

export interface BusInfo {
  route?: TransitRoute;
  headsign?: string;
  live: boolean;
  label?: string;
  updated?: Date;
  speed?: number;
}

/** One bus on the map, gliding smoothly toward its latest known position. */
class Bus {
  readonly object: THREE.Group;
  info: BusInfo;
  private readonly target = new THREE.Vector3();
  private targetHeading = 0;
  private heading = 0;
  private placed = false;
  seen = true;

  constructor(model: THREE.Group, info: BusInfo) {
    this.object = model;
    this.info = info;
  }

  moveTo(x: number, z: number, heading: number, terrain: Terrain): void {
    this.target.set(x, terrain.heightAt(x, z), z);
    this.targetHeading = heading;
    if (!this.placed) {
      this.object.position.copy(this.target);
      this.heading = heading;
      this.placed = true;
    }
  }

  update(dt: number, terrain: Terrain, camera: THREE.Camera): void {
    const pos = this.object.position;
    const k = 1 - Math.exp(-dt * 1.2);
    // If the bus jumped a long way (e.g. a new trip started), don't slide across town.
    if (pos.distanceTo(this.target) > 400) pos.copy(this.target);
    else pos.lerp(this.target, k);
    pos.y = terrain.heightAt(pos.x, pos.z);
    let diff = this.targetHeading - this.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.heading += diff * Math.min(1, dt * 3);
    this.object.rotation.y = -this.heading;
    // Grow when zoomed out so buses stay easy to spot.
    const distance = camera.position.distanceTo(pos);
    this.object.scale.setScalar(THREE.MathUtils.clamp(distance / 260, 1, 7));
  }
}

const STOP_COLOUR = new THREE.Color('#2f6fd6');
const ALERT_STOP_COLOUR = new THREE.Color('#f0a020');

/** Bus routes drawn on the streets, bus stops, and the buses themselves (live when possible). */
export class BusLayer {
  readonly group = new THREE.Group();
  readonly stopMesh: THREE.InstancedMesh;
  status: FeedStatus = { mode: 'loading' };
  onStatus?: (status: FeedStatus) => void;

  readonly data: TransitData;
  readonly schedule: Schedule;
  readonly predictions: Predictions;
  readonly alerts: ServiceAlerts;
  private readonly terrain: Terrain;
  private readonly routeById = new Map<string, TransitRoute>();
  private readonly tripById = new Map<string, number>();
  private readonly routeMeshes = new Map<string, THREE.Mesh>();
  private readonly buses = new Map<string, Bus>();
  private readonly busRoot = new THREE.Group();
  private liveFailures = 0;
  /** stops named in a service alert: drawn amber and a little bigger */
  private alertStops = new Set<number>();
  private scheduleTimer = 0;

  constructor(data: TransitData, terrain: Terrain) {
    this.data = data;
    this.terrain = terrain;
    this.schedule = new Schedule(data);
    this.predictions = new Predictions(data, this.schedule);
    this.alerts = new ServiceAlerts(data);
    for (const r of data.routes) this.routeById.set(r.id, r);
    data.trips.forEach((t, i) => this.tripById.set(t.id, i));
    this.group.name = 'buses';
    this.buildRouteLines();
    this.stopMesh = this.buildStops();
    this.scaleStops(null);
    this.group.add(this.stopMesh, this.busRoot);
  }

  get routes(): TransitRoute[] {
    return this.data.routes.filter((r) => this.routeMeshes.has(r.id));
  }

  /** Highlights one route (or all, with null): others fade back. */
  focusRoute(routeId: string | null): void {
    for (const [id, mesh] of this.routeMeshes) {
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = routeId === null || routeId === id ? 0.92 : 0.12;
      mesh.renderOrder = routeId === id ? 2 : 1;
    }
    for (const bus of this.buses.values()) {
      bus.object.visible = routeId === null || bus.info.route?.id === routeId;
    }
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
    for (const bus of this.buses.values()) bus.update(dt, this.terrain, camera);
    this.scaleStops(camera);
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
      const bus = this.busFor_(`live:${v.vehicleId}`, route);
      bus.info = {
        route, headsign: trip?.headsign, live: true, label: v.label,
        updated: v.timestamp ? new Date(v.timestamp * 1000) : new Date(), speed: v.speed,
      };
      const p = toLocal(v.lat, v.lon);
      const heading = v.bearing !== undefined ? (v.bearing * Math.PI) / 180 : bus.object.rotation.y * -1;
      bus.moveTo(p.x, p.z, heading, this.terrain);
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
      bus.info = { route, headsign: trip.headsign, live: false };
      const at = pointAlong(shape, distance);
      // Heading: 0 = north (-z), clockwise.
      bus.moveTo(at.x, at.z, Math.atan2(at.dx, -at.dz), this.terrain);
      bus.seen = true;
      count++;
    }
    this.removeUnseen();
    if (this.status.mode === 'scheduled' && this.status.buses !== count) this.setStatus({ mode: 'scheduled', buses: count });
  }

  private busFor_(key: string, route?: TransitRoute): Bus {
    let bus = this.buses.get(key);
    if (!bus || bus.info.route?.id !== route?.id) {
      if (bus) this.busRoot.remove(bus.object);
      bus = new Bus(busModel(route?.color ?? '#8a8f99'), { route, live: false });
      this.buses.set(key, bus);
      this.busRoot.add(bus.object);
    }
    return bus;
  }

  private removeUnseen(): void {
    for (const [key, bus] of this.buses) {
      if (!bus.seen) {
        this.busRoot.remove(bus.object);
        this.buses.delete(key);
      }
    }
  }

  private clearBuses(): void {
    for (const bus of this.buses.values()) this.busRoot.remove(bus.object);
    this.buses.clear();
  }

  private buildRouteLines(): void {
    const shapesByRoute = new Map<string, Set<string>>();
    for (const t of this.data.trips) {
      if (!shapesByRoute.has(t.route)) shapesByRoute.set(t.route, new Set());
      shapesByRoute.get(t.route)!.add(t.shape);
    }
    let lift = 0.5;
    for (const route of this.data.routes) {
      const shapes = shapesByRoute.get(route.id);
      if (!shapes) continue;
      const ribbons = new RibbonBuilder(this.terrain);
      const colour = new THREE.Color(route.color);
      for (const id of shapes) {
        const shape = this.data.shapes[id];
        if (shape) ribbons.add(shape.p, 2.4, colour, lift);
      }
      lift += 0.04; // so overlapping routes don't flicker
      const mesh = ribbons.build(new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }));
      mesh.name = `route:${route.id}`;
      mesh.renderOrder = 1;
      this.routeMeshes.set(route.id, mesh);
      this.group.add(mesh);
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

  /** Paints stops named in a service alert amber, and the rest blue. */
  markAlertStops(stops: Set<number>): void {
    this.alertStops = stops;
    for (let i = 0; i < this.data.stops.length; i++) this.stopMesh.setColorAt(i, stops.has(i) ? ALERT_STOP_COLOUR : STOP_COLOUR);
    this.stopMesh.instanceColor!.needsUpdate = true;
  }

  private scaleStops(camera: THREE.Camera | null): void {
    const mesh = this.stopMesh as THREE.InstancedMesh | undefined;
    if (!mesh) return;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    this.data.stops.forEach((stop, i) => {
      p.set(stop.x, this.terrain.heightAt(stop.x, stop.z), stop.z);
      const scale = (camera ? THREE.MathUtils.clamp(camera.position.distanceTo(p) / 220, 1, 4) : 1) * (this.alertStops.has(i) ? 1.6 : 1);
      if (camera) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.position.x - p.x, camera.position.z - p.z));
      mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(scale)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}

/** A simple placeholder bus: body in the route's colour, dark windows, white roof. */
function busModel(colour: string): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 11).translate(0, 1.6, 0), new THREE.MeshLambertMaterial({ color: colour }));
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.9, 10.2).translate(0, 2.1, 0), new THREE.MeshLambertMaterial({ color: '#2b3440' }));
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 0.1).translate(0, 2.05, -5.52), new THREE.MeshLambertMaterial({ color: '#2b3440' }));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 10.6).translate(0, 2.92, 0), new THREE.MeshLambertMaterial({ color: '#f4f4f2' }));
  const wheelGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2.7, 10).rotateZ(Math.PI / 2);
  const wheelMaterial = new THREE.MeshLambertMaterial({ color: '#25272b' });
  for (const z of [-3.6, 3.4]) group.add(new THREE.Mesh(wheelGeometry.clone().translate(0, 0.5, z), wheelMaterial));
  group.add(body, windows, windscreen, roof);
  return group;
}
