import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Forest, TreeCrowns } from '../trees';
import { FENCE_BREAK_SPEED, FENCE_KEEP, PANEL_LENGTH, SmashGrid, treeSmashable, type FenceSpot, type Smashable } from './smashables';

interface TreeThing extends Smashable { kind: 'tree'; trees: TreeCrowns; index: number; y: number }
interface FenceThing extends Smashable { kind: 'fence'; heading: number; y: number; flight?: Flight }
/** A tree or a fence panel the car can meet. */
export type Thing = TreeThing | FenceThing;

/** A tree on its way down (or swaying after a bump), turning about the foot of its trunk. */
interface Topple {
  tree: TreeThing;
  /** the horizontal line it turns about: across the way it falls */
  axis: THREE.Vector3;
  angle: number;
  /** how fast it's turning (radians per second) */
  rate: number;
  /** just swaying (a big tree that was bumped), not falling */
  sway: number;
  age: number;
  /** where the trunk and the crown (as the seasons last sized it) were before it moved */
  trunk: THREE.Matrix4;
  base: THREE.Matrix4;
}

/** A fence panel flying through the air, then lying on the ground. */
interface Flight {
  at: THREE.Vector3;
  velocity: THREE.Vector3;
  turn: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  spin: number;
  landed: boolean;
  age: number;
}

/** A fallen tree lies at this angle (radians: a little short of flat, resting on its branches). */
const LYING = 1.42;
/** Knocked trees fall this far (radians) off the car's path, to the side they were hit on. */
const SIDEWAYS = 0.95;
const GRAVITY = 20;
/** Knocked-over things are put back once they've been down this long (seconds)... */
const PUT_BACK_AFTER = 25;
/** ...and the car is at least this far away (metres), so you don't see it happen. */
const PUT_BACK_BEYOND = 140;
/** Fences are drawn within this distance of the car (metres)... */
const FENCES_WITHIN = 260;
/** ...refreshed whenever the car has moved this far... */
const REFRESH_AFTER = 30;
/** ...up to this many at once. */
const MOST_FENCES = 2500;

/**
 * Drive mode's knock-over-able scenery: it finds the trees and fence panels
 * near the car, tips trees over and sends fence panels flying when the car
 * smashes through, sways big trees it bumps, and quietly puts everything back
 * once you've driven well away. Fences only show while driving.
 */
export class Scenery {
  readonly group = new THREE.Group();
  private readonly grid = new SmashGrid<Thing>();
  private readonly fences: FenceThing[] = [];
  private readonly fenceMesh: THREE.InstancedMesh;
  private shown: FenceThing[] = [];
  private shownFrom = new THREE.Vector2(Infinity, Infinity);
  private readonly topples = new Map<TreeThing, Topple>();
  private readonly flying = new Set<FenceThing>();
  private readonly down = new Map<Thing, number>();
  private clock = 0;
  private readonly m = new THREE.Matrix4();
  private readonly pivot = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly crown = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly usualSize = new THREE.Vector3();

  constructor(forest: Pick<Forest, 'broadleaf' | 'conifers'>, fences: readonly FenceSpot[], private readonly groundAt: (x: number, z: number) => number) {
    for (const trees of [forest.broadleaf, forest.conifers]) {
      trees.spots.forEach((spot, index) => this.grid.add({ ...treeSmashable(spot), kind: 'tree', trees, index, y: spot.y }));
    }
    for (const f of fences) {
      const fence: FenceThing = {
        kind: 'fence', x: f.x, z: f.z, heading: f.heading, y: groundAt(f.x, f.z),
        r: 1, breakAt: FENCE_BREAK_SPEED, keep: FENCE_KEEP, standing: true,
      };
      this.fences.push(fence);
      this.grid.add(fence);
    }
    this.fenceMesh = new THREE.InstancedMesh(fenceGeometry(), new THREE.MeshLambertMaterial({ color: '#f2ede2', flatShading: true }), MOST_FENCES);
    this.fenceMesh.name = 'drive-fences';
    this.fenceMesh.count = 0;
    this.fenceMesh.castShadow = true;
    this.fenceMesh.frustumCulled = false;
    this.group.name = 'drive-scenery';
    this.group.add(this.fenceMesh);
  }

  /** How many fence panels there are in all (for tests and the docs). */
  get fenceCount(): number {
    return this.fences.length;
  }

  /** Trees and fence panels within about 16 m of (x, z), standing or not. */
  near(x: number, z: number): Iterable<Thing> {
    return this.grid.near(x, z);
  }

  /**
   * Knocks a thing over, the way the car (at carX, carZ, heading along fx, fz
   * at `speed` m/s) was going. Trees fall off to the side they were hit on,
   * out of the car's way, so you can watch them go.
   */
  knock(thing: Thing, carX: number, carZ: number, fx: number, fz: number, speed: number): void {
    if (!thing.standing) return;
    thing.standing = false;
    this.down.set(thing, this.clock);
    const along = Math.sign(speed) || 1;
    fx *= along; fz *= along;
    if (thing.kind === 'tree') {
      const swaying = this.topples.get(thing);
      if (swaying) this.straighten(swaying);
      // Which side of the car it's on: +1 on the right, which is (-fz, fx); a lower heading turns right.
      const side = Math.sign((thing.z - carZ) * fx - (thing.x - carX) * fz) || (Math.random() < 0.5 ? -1 : 1);
      const heading = Math.atan2(fx, fz) - side * SIDEWAYS;
      this.topples.set(thing, this.startTopple(thing, Math.sin(heading), Math.cos(heading), 0.5 + Math.abs(speed) * 0.08, 0));
      return;
    }
    const fast = Math.abs(speed);
    const sideways = (Math.random() - 0.5) * 3;
    thing.flight = {
      at: new THREE.Vector3(thing.x, thing.y, thing.z),
      velocity: new THREE.Vector3(fx * fast * (0.7 + Math.random() * 0.4) + fz * sideways, 2.5 + fast * 0.25 + Math.random() * 2, fz * fast * (0.7 + Math.random() * 0.4) - fx * sideways),
      turn: new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, thing.heading),
      spinAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      spin: 4 + Math.random() * 6,
      landed: false,
      age: 0,
    };
    this.flying.add(thing);
  }

  /** A big tree the car bumped into gives a shake (`strength` 0 to 1). */
  sway(thing: Thing, fx: number, fz: number, strength: number): void {
    if (thing.kind !== 'tree' || !thing.standing || this.topples.has(thing) || strength < 0.05) return;
    this.topples.set(thing, this.startTopple(thing, fx, fz, 0, 0.03 + strength * 0.08));
  }

  /** Every frame while driving: things fall and fly, fences near the car are drawn, and far-off ones are put back. */
  update(dt: number, carX: number, carZ: number): void {
    this.clock += dt;
    for (const topple of this.topples.values()) this.moveTopple(topple, dt);
    let moved = false;
    for (const fence of this.flying) {
      if (this.fly(fence, dt)) this.flying.delete(fence);
      moved = true;
    }
    if (Math.hypot(carX - this.shownFrom.x, carZ - this.shownFrom.y) > REFRESH_AFTER) {
      this.putBackFarOnes(carX, carZ);
      this.showFencesNear(carX, carZ);
    } else if (moved) {
      this.drawFences();
    }
  }

  /** Stands everything back up (a new round, or leaving drive mode). */
  putEverythingBack(): void {
    for (const thing of [...this.down.keys()]) this.putBack(thing);
    for (const topple of [...this.topples.values()]) this.straighten(topple);
    this.shownFrom.set(Infinity, Infinity);
  }

  private startTopple(tree: TreeThing, fx: number, fz: number, rate: number, sway: number): Topple {
    const { trunks, matrices } = tree.trees;
    const trunk = new THREE.Matrix4(), base = new THREE.Matrix4().fromArray(matrices, tree.index * 16);
    trunks.getMatrixAt(tree.index, trunk);
    // Turning about (fz, 0, -fx) tips the top towards (fx, fz).
    const length = Math.hypot(fx, fz) || 1;
    return { tree, axis: new THREE.Vector3(fz / length, 0, -fx / length), angle: 0, rate, sway, age: 0, trunk, base };
  }

  private moveTopple(topple: Topple, dt: number): void {
    topple.age += dt;
    if (topple.sway) {
      topple.angle = topple.sway * Math.exp(-3 * topple.age) * Math.sin(13 * topple.age);
      if (topple.age > 1.6) { this.straighten(topple); return; }
    } else {
      if (topple.angle >= LYING && topple.rate === 0) return;
      // Like a pole falling: slow to start, faster as it goes, with a small bounce when it lands.
      topple.rate += 7 * Math.sin(topple.angle + 0.12) * dt;
      topple.angle += topple.rate * dt;
      if (topple.angle >= LYING) {
        topple.angle = LYING;
        topple.rate = topple.rate > 0.6 ? -topple.rate * 0.22 : 0;
      }
    }
    this.leanTree(topple, topple.angle);
  }

  /** Puts a tree at `angle` from upright, turning about the foot of its trunk. */
  private leanTree(topple: Topple, angle: number): void {
    const { tree } = topple;
    const { trunks, crowns, matrices } = tree.trees;
    this.turn.setFromAxisAngle(topple.axis, angle);
    this.pivot.makeTranslation(tree.x, tree.y, tree.z)
      .multiply(this.m.makeRotationFromQuaternion(this.turn))
      .multiply(this.m.makeTranslation(-tree.x, -tree.y, -tree.z));
    trunks.setMatrixAt(tree.index, this.m.multiplyMatrices(this.pivot, topple.trunk));
    // The crown: the seasons may have resized it, so turn its current size, from its upright spot.
    const crown = this.crown.multiplyMatrices(this.pivot, topple.base);
    crown.toArray(matrices, tree.index * 16);
    crowns.getMatrixAt(tree.index, this.m);
    const size = this.size.setFromMatrixScale(this.m).divide(this.usualSize.setFromMatrixScale(topple.base));
    crown.decompose(this.at, this.turn, this.scale);
    crowns.setMatrixAt(tree.index, this.m.compose(this.at, this.turn, this.scale.multiply(size)));
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
  }

  /** Stands a tree back up and forgets it was moving. */
  private straighten(topple: Topple): void {
    this.leanTree(topple, 0);
    this.topples.delete(topple.tree);
  }

  /** Moves a flying fence panel on; true once it has come to rest. */
  private fly(fence: FenceThing, dt: number): boolean {
    const f = fence.flight!;
    f.age += dt;
    const ground = this.groundAt(f.at.x, f.at.z) + 0.04;
    if (!f.landed) {
      f.velocity.y -= GRAVITY * dt;
      f.at.addScaledVector(f.velocity, dt);
      f.turn.premultiply(this.turn.setFromAxisAngle(f.spinAxis, f.spin * dt));
      if (f.at.y <= ground && f.velocity.y < 0) {
        f.at.y = ground;
        f.velocity.multiplyScalar(0.35);
        f.velocity.y = Math.abs(f.velocity.y) > 1.5 ? -f.velocity.y : 0;
        f.spin *= 0.5;
        f.landed = f.velocity.y === 0;
      }
      return false;
    }
    // On the ground: slide to a stop and settle flat.
    f.velocity.multiplyScalar(Math.max(0, 1 - dt * 4));
    f.at.addScaledVector(f.velocity, dt);
    f.at.y = ground;
    const yaw = Math.atan2(2 * (f.turn.w * f.turn.y + f.turn.x * f.turn.z), 1 - 2 * (f.turn.y * f.turn.y + f.turn.x * f.turn.x));
    const flat = this.turn.setFromEuler(new THREE.Euler(0, yaw, Math.PI / 2, 'YXZ'));
    f.turn.slerp(flat, Math.min(1, dt * 8));
    return f.age > 4;
  }

  /** Puts back things knocked over a while ago, when the car is well away from them. */
  private putBackFarOnes(carX: number, carZ: number): void {
    for (const [thing, when] of this.down) {
      if (this.clock - when > PUT_BACK_AFTER && Math.hypot(thing.x - carX, thing.z - carZ) > PUT_BACK_BEYOND) this.putBack(thing);
    }
  }

  private putBack(thing: Thing): void {
    thing.standing = true;
    this.down.delete(thing);
    if (thing.kind === 'tree') {
      const topple = this.topples.get(thing);
      if (topple) this.straighten(topple);
    } else {
      thing.flight = undefined;
      this.flying.delete(thing);
    }
  }

  private showFencesNear(x: number, z: number): void {
    this.shownFrom.set(x, z);
    this.shown = this.fences.filter((f) => Math.abs(f.x - x) < FENCES_WITHIN && Math.abs(f.z - z) < FENCES_WITHIN && Math.hypot(f.x - x, f.z - z) < FENCES_WITHIN);
    if (this.shown.length > MOST_FENCES) this.shown.length = MOST_FENCES;
    this.drawFences();
  }

  private drawFences(): void {
    const mesh = this.fenceMesh;
    const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    this.shown.forEach((fence, i) => {
      if (fence.flight) mesh.setMatrixAt(i, this.m.compose(fence.flight.at, fence.flight.turn, one));
      else mesh.setMatrixAt(i, this.m.compose(p.set(fence.x, fence.y, fence.z), this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, fence.heading), one));
    });
    mesh.count = this.shown.length;
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A white picket fence panel, 2.4 m long and about 1 m tall, standing on its base with its length along +z. */
function fenceGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const y of [0.3, 0.72]) parts.push(new THREE.BoxGeometry(0.04, 0.08, PANEL_LENGTH).translate(0, y, 0));
  const pickets = 7;
  for (let i = 0; i < pickets; i++) {
    const z = -PANEL_LENGTH / 2 + 0.12 + (i * (PANEL_LENGTH - 0.24)) / (pickets - 1);
    parts.push(new THREE.BoxGeometry(0.03, 0.95, 0.1).translate(0.035, 0.475, z));
    // A pointed top.
    parts.push(new THREE.ConeGeometry(0.07, 0.12, 4, 1).rotateY(Math.PI / 4).scale(0.45, 1, 1).translate(0.035, 1.01, z));
  }
  const merged = mergeGeometries(parts.map((g) => g.toNonIndexed()))!;
  merged.computeVertexNormals();
  return merged;
}
