import * as THREE from 'three';
import type { TransitData } from '../data';
import { RibbonBuilder } from '../ribbons';
import type { Terrain } from '../terrain';
import type { Journey } from './planner';

/** Draws a planned trip on the map: bus rides in their route colours, walks as dots, and start and end pins. */
export class PlanLayer {
  readonly group = new THREE.Group();
  private readonly terrain: Terrain;
  private readonly data: TransitData;

  constructor(data: TransitData, terrain: Terrain) {
    this.data = data;
    this.terrain = terrain;
    this.group.name = 'plan';
  }

  private pins: THREE.Group[] = [];

  clear(): void {
    this.pins = [];
    for (const child of [...this.group.children]) {
      this.group.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
  }

  show(journey: Journey, from: { x: number; z: number }, to: { x: number; z: number }): void {
    this.clear();
    const dots: number[] = [];
    for (const leg of journey.legs) {
      if (leg.kind === 'walk') {
        dots.push(...spaced(leg.points, 12));
      } else {
        const trip = this.data.trips[leg.tripIndex];
        const shape = this.data.shapes[trip.shape];
        const route = this.data.routes.find((r) => r.id === trip.route);
        const a = trip.times[leg.boardIndex][2], b = trip.times[leg.alightIndex][2];
        if (!shape || a < 0 || b < 0) continue;
        const ribbons = new RibbonBuilder(this.terrain);
        ribbons.add(slice(shape, a, b), 11, new THREE.Color(route?.color ?? '#555'), 1.4);
        const mesh = ribbons.build(new THREE.MeshBasicMaterial({
          vertexColors: true, depthWrite: false, transparent: true, opacity: 0.95,
          polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
        }));
        mesh.renderOrder = 4;
        this.group.add(mesh);
      }
    }
    if (dots.length) this.group.add(this.walkDots(dots));
    this.pins = [pin(from, '#2fb45a', this.terrain), pin(to, '#d6452f', this.terrain)];
    this.group.add(...this.pins);
  }

  /** Grows the start and end pins when zoomed out, so they stay easy to spot. */
  update(camera: THREE.Camera): void {
    for (const p of this.pins) p.scale.setScalar(THREE.MathUtils.clamp(camera.position.distanceTo(p.position) / 300, 1, 10));
  }

  private walkDots(xz: number[]): THREE.InstancedMesh {
    const geometry = new THREE.CylinderGeometry(2.6, 2.6, 0.3, 10);
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: '#23303a' }), xz.length / 2);
    const m = new THREE.Matrix4();
    for (let i = 0; i < xz.length; i += 2) {
      m.makeTranslation(xz[i], this.terrain.heightAt(xz[i], xz[i + 1]) + 1.5, xz[i + 1]);
      mesh.setMatrixAt(i / 2, m);
    }
    mesh.renderOrder = 5;
    return mesh;
  }
}

/** The part of a route line between two distances along it. */
function slice(shape: { p: number[]; d: number[] }, from: number, to: number): number[] {
  const out: number[] = [];
  const { p, d } = shape;
  const at = (dist: number) => {
    let i = 0;
    while (i + 2 < d.length && d[i + 1] < dist) i++;
    const f = d[i + 1] > d[i] ? Math.min(1, Math.max(0, (dist - d[i]) / (d[i + 1] - d[i]))) : 0;
    return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f];
  };
  out.push(...at(from));
  for (let i = 0; i < d.length; i++) if (d[i] > from && d[i] < to) out.push(p[i * 2], p[i * 2 + 1]);
  out.push(...at(to));
  return out;
}

/** Points every `gap` metres along a line. */
function spaced(points: number[], gap: number): number[] {
  const out: number[] = [];
  let carry = 0;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const x0 = points[i], z0 = points[i + 1], x1 = points[i + 2], z1 = points[i + 3];
    const len = Math.hypot(x1 - x0, z1 - z0);
    let t = carry;
    while (t <= len) {
      const f = len > 0 ? t / len : 0;
      out.push(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f);
      t += gap;
    }
    carry = t - len;
  }
  return out;
}

function pin(at: { x: number; z: number }, colour: string, terrain: Terrain): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: colour });
  const head = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), material);
  head.position.y = 16;
  const stem = new THREE.Mesh(new THREE.ConeGeometry(2.2, 12, 12).rotateX(Math.PI), material.clone());
  stem.position.y = 8;
  group.add(head, stem);
  group.position.set(at.x, terrain.heightAt(at.x, at.z), at.z);
  return group;
}
