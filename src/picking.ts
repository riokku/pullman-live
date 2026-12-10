import * as THREE from 'three';
import type { BuildingLayer } from './buildings';
import type { MapData } from './data';
import type { Hud } from './hud';
import type { PlacePins } from './places';
import type { BusLayer } from './transit/buses';

export type Picked =
  | { kind: 'place'; index: number }
  | { kind: 'stop'; index: number }
  | { kind: 'bus'; object: THREE.Object3D }
  | { kind: 'building'; index: number };

interface Layers { places: PlacePins; buses: BusLayer; buildings: BuildingLayer; map: MapData }

/** Turns mouse hovers and taps into "what's under the pointer". */
export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly canvas: HTMLCanvasElement;
  private readonly camera: THREE.Camera;
  private readonly layers: Layers;
  private readonly hud: Hud;
  private down: { x: number; y: number; time: number } | null = null;
  private hoverQueued = false;
  private lastMove: PointerEvent | null = null;

  constructor(canvas: HTMLCanvasElement, camera: THREE.Camera, layers: Layers, hud: Hud) {
    this.canvas = canvas;
    this.camera = camera;
    this.layers = layers;
    this.hud = hud;
    this.raycaster.firstHitOnly = true;
    canvas.addEventListener('pointerdown', (e) => {
      this.down = { x: e.clientX, y: e.clientY, time: performance.now() };
    });
    canvas.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.time > 600) return;
      const picked = this.pick(e.clientX, e.clientY);
      if (picked) this.hud.open(picked);
      else this.hud.close();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.lastMove = e;
      if (this.hoverQueued) return;
      this.hoverQueued = true;
      requestAnimationFrame(() => {
        this.hoverQueued = false;
        const m = this.lastMove;
        if (!m || m.buttons) {
          this.hud.hover(null, 0, 0);
          return;
        }
        this.hud.hover(this.pick(m.clientX, m.clientY), m.clientX, m.clientY);
      });
    });
    canvas.addEventListener('pointerleave', () => this.hud.hover(null, 0, 0));
  }

  pick(clientX: number, clientY: number): Picked | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const { places, buses, buildings, map } = this.layers;
    const hits = this.raycaster.intersectObjects([places.mesh, buses.stopMesh, buses.stopDetails, ...buses.busObjects, buildings.mesh], true);
    for (const hit of hits) {
      if (hit.object === places.mesh && hit.instanceId !== undefined) return { kind: 'place', index: hit.instanceId };
      if ((hit.object === buses.stopMesh || hit.object === buses.stopDetails) && hit.instanceId !== undefined) return { kind: 'stop', index: hit.instanceId };
      if (hit.object === buildings.mesh && hit.face) {
        const index = buildings.triangleOwner[Math.floor(hit.face.a / 3)];
        // Only buildings with a name have something to show.
        return map.buildings[index]?.n ? { kind: 'building', index } : null;
      }
      // The whole bus, not the part that was hit, so its card can keep its times current.
      const bus = buses.busObjectOf(hit.object);
      if (bus && buses.busFor(bus)) return { kind: 'bus', object: bus };
    }
    return null;
  }
}
