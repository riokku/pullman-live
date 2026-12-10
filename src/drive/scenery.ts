import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Forest, TreeCrowns } from '../trees';
import { FENCE_BREAK_SPEED, PANEL_LENGTH, PROPS, SmashGrid, treeSmashable, type PropKind, type PropSpot, type Smashable } from './smashables';

interface TreeThing extends Smashable { kind: 'tree'; trees: TreeCrowns; index: number; y: number }
interface PropThing extends Smashable {
  kind: 'prop'; prop: PropKind; heading: number; y: number; shade: number; flight?: Flight;
  /** how much the ground rises along a fence panel (metres per metre), so it follows a slope (0 for other things) */
  slope: number;
}
/** A tree, or a fence panel, mailbox, bin, street sign or cone, that the car can meet. */
export type Thing = TreeThing | PropThing;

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

/** A street thing flying through the air, then lying on the ground. */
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
/** Street things are drawn within this distance of the car (metres)... */
const PROPS_WITHIN = 260;
/** ...refreshed whenever the car has moved this far... */
const REFRESH_AFTER = 30;
/** ...up to this many of each kind at once. */
const MOST_SHOWN: Record<PropKind, number> = { fence: 2500, mailbox: 1200, bin: 1500, sign: 600, cone: 400 };
/** Wheelie bins come in these colours: rubbish (grey), recycling (blue) and garden waste (green). */
/** Small street things are drawn this much bigger than life, to be seen from the chase camera. */
const BIGGER = 1.35;
/** The street things drawn `BIGGER`. */
const DRAWN_BIGGER = new Set<PropKind>(['mailbox', 'bin', 'cone']);
const BIN_COLOURS = ['#5a5e63', '#2f63a3', '#3f7d47'];

/**
 * Drive mode's knock-over-able scenery: it finds the trees and street things
 * (fence panels, mailboxes, bins, street signs and cones) near the car, tips
 * trees over and sends street things flying when the car smashes through,
 * sways big trees it bumps, and quietly puts everything back once you've
 * driven well away. Street things only show while driving.
 */
export class Scenery {
  readonly group = new THREE.Group();
  private readonly grid = new SmashGrid<Thing>();
  private readonly props: PropThing[] = [];
  private readonly meshes = new Map<PropKind, THREE.InstancedMesh>();
  private readonly shown = new Map<PropKind, PropThing[]>();
  private shownFrom = new THREE.Vector2(Infinity, Infinity);
  private readonly topples = new Map<TreeThing, Topple>();
  private readonly flying = new Set<PropThing>();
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

  constructor(forest: Pick<Forest, 'kinds'>, props: readonly PropSpot[], private readonly groundAt: (x: number, z: number) => number) {
    for (const trees of forest.kinds) {
      trees.spots.forEach((spot, index) => this.grid.add({ ...treeSmashable(spot), kind: 'tree', trees, index, y: spot.y }));
    }
    for (const p of props) {
      const { r, keep } = PROPS[p.kind];
      const prop: PropThing = {
        kind: 'prop', prop: p.kind, x: p.x, z: p.z, heading: p.heading, shade: p.shade, ...fenceGround(p, groundAt),
        r, breakAt: FENCE_BREAK_SPEED, keep, standing: true,
      };
      this.props.push(prop);
      this.grid.add(prop);
    }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    for (const kind of Object.keys(PROPS) as PropKind[]) {
      const mesh = new THREE.InstancedMesh(PROP_SHAPES[kind](), material, MOST_SHOWN[kind]);
      mesh.name = `drive-${kind}s`;
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.meshes.set(kind, mesh);
      this.shown.set(kind, []);
      this.group.add(mesh);
    }
    this.group.name = 'drive-scenery';
  }

  /**
   * Draws the street things with their Blender models (see `propModels.ts`) in place of the
   * stand-in shapes. The models are life-size; mailboxes, bins and cones are drawn bigger, like the
   * stand-ins. Only the picture changes: what the car meets, and how, stays the same.
   */
  useModels(models: Partial<Record<PropKind, THREE.BufferGeometry>>): void {
    for (const [kind, model] of Object.entries(models) as [PropKind, THREE.BufferGeometry][]) {
      const mesh = this.meshes.get(kind);
      if (!mesh) continue;
      const size = DRAWN_BIGGER.has(kind) ? BIGGER : 1;
      mesh.geometry.dispose();
      mesh.geometry = model.scale(size, size, size);
    }
  }

  /** How many of each kind of street thing there are in all (for tests and the docs). */
  get propCounts(): Record<PropKind, number> {
    const counts = { fence: 0, mailbox: 0, bin: 0, sign: 0, cone: 0 };
    for (const p of this.props) counts[p.prop]++;
    return counts;
  }

  /** Trees and street things within about 16 m of (x, z), standing or not. */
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
    const fast = Math.abs(speed) * PROPS[thing.prop].fling;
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

  /** Every frame while driving: things fall and fly, street things near the car are drawn, and far-off ones are put back. */
  update(dt: number, carX: number, carZ: number): void {
    this.clock += dt;
    for (const topple of this.topples.values()) this.moveTopple(topple, dt);
    let moved = false;
    for (const prop of this.flying) {
      if (this.fly(prop, dt)) this.flying.delete(prop);
      moved = true;
    }
    if (Math.hypot(carX - this.shownFrom.x, carZ - this.shownFrom.y) > REFRESH_AFTER) {
      this.putBackFarOnes(carX, carZ);
      this.showPropsNear(carX, carZ);
    } else if (moved) {
      this.drawProps();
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

  /** Moves a flying street thing on; true once it has come to rest. */
  private fly(prop: PropThing, dt: number): boolean {
    const f = prop.flight!;
    f.age += dt;
    const ground = this.groundAt(f.at.x, f.at.z) + PROPS[prop.prop].lift;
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

  private showPropsNear(x: number, z: number): void {
    this.shownFrom.set(x, z);
    for (const list of this.shown.values()) list.length = 0;
    for (const p of this.props) {
      if (Math.abs(p.x - x) > PROPS_WITHIN || Math.abs(p.z - z) > PROPS_WITHIN || Math.hypot(p.x - x, p.z - z) > PROPS_WITHIN) continue;
      const list = this.shown.get(p.prop)!;
      if (list.length < MOST_SHOWN[p.prop]) list.push(p);
    }
    this.drawProps();
  }

  private drawProps(): void {
    const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), colour = new THREE.Color(), shear = new THREE.Matrix4();
    for (const [kind, list] of this.shown) {
      const mesh = this.meshes.get(kind)!;
      list.forEach((prop, i) => {
        if (prop.flight) mesh.setMatrixAt(i, this.m.compose(prop.flight.at, prop.flight.turn, one));
        else {
          this.m.compose(p.set(prop.x, prop.y, prop.z), this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, prop.heading), one);
          // A fence panel on a slope steps up with the ground along its length (+z), its posts still upright.
          if (prop.slope) this.m.multiply(shear.makeShear(0, 0, 0, 0, 0, prop.slope));
          mesh.setMatrixAt(i, this.m);
        }
        if (kind === 'bin') mesh.setColorAt(i, colour.set(BIN_COLOURS[Math.min(BIN_COLOURS.length - 1, Math.floor(prop.shade * BIN_COLOURS.length))]));
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

/**
 * Where a street thing stands: on the ground under it, and for a fence panel, how much the
 * ground rises from one end to the other, so the panel follows it rather than hovering at
 * one end and sinking at the other.
 */
export function fenceGround(p: PropSpot, groundAt: (x: number, z: number) => number): { y: number; slope: number } {
  if (p.kind !== 'fence') return { y: groundAt(p.x, p.z), slope: 0 };
  const half = PANEL_LENGTH / 2, fx = Math.sin(p.heading) * half, fz = Math.cos(p.heading) * half;
  const ahead = groundAt(p.x + fx, p.z + fz), behind = groundAt(p.x - fx, p.z - fz);
  return { y: (ahead + behind) / 2, slope: (ahead - behind) / PANEL_LENGTH };
}

/** Gives every corner of a shape one colour, so differently coloured parts can share one material. */
export function painted(geometry: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex);
  const colours = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([c.r, c.g, c.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.deleteAttribute('uv');
  return g;
}

export function merged(parts: THREE.BufferGeometry[], scale = 1): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts)!.scale(scale, scale, scale);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The shapes of the street things, each standing on its base at the origin,
 * facing +z (towards the road, for mailboxes and bins). Plain low-poly
 * stand-ins until their Blender models (`propModels.ts`) arrive. Mailboxes, bins and
 * cones are drawn a third bigger than life, so they're easy to spot from
 * the chase camera.
 */
const PROP_SHAPES: Record<PropKind, () => THREE.BufferGeometry> = {
  fence: fenceGeometry,
  mailbox: () => merged([
    painted(new THREE.BoxGeometry(0.1, 1.0, 0.1).translate(0, 0.5, -0.1), '#6b4b33'),
    painted(new THREE.BoxGeometry(0.24, 0.22, 0.48).translate(0, 1.1, 0), '#2e3135'),
    painted(new THREE.BoxGeometry(0.03, 0.2, 0.05).translate(0.14, 1.2, -0.12), '#d8402f'),
  ], BIGGER),
  // The body is white so each bin's own colour shows; the lid is a darker shade of it.
  bin: () => merged([
    painted(new THREE.CylinderGeometry(0.33, 0.28, 0.95, 4).rotateY(Math.PI / 4).translate(0, 0.475, 0), '#ffffff'),
    painted(new THREE.BoxGeometry(0.62, 0.06, 0.66).translate(0, 0.98, 0.02), '#9a9a9a'),
    painted(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8).rotateZ(Math.PI / 2).translate(0, 0.09, -0.28), '#222222'),
  ], BIGGER),
  sign: () => merged([
    painted(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 6).translate(0, 1.3, 0), '#9aa1a8'),
    painted(new THREE.BoxGeometry(0.03, 0.22, 0.95).translate(0, 2.42, 0), '#2e7d4f'),
    painted(new THREE.BoxGeometry(0.95, 0.22, 0.03).translate(0, 2.66, 0), '#2e7d4f'),
  ]),
  cone: () => merged([
    painted(new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.02, 0), '#ff6a1a'),
    painted(new THREE.ConeGeometry(0.17, 0.62, 8).translate(0, 0.35, 0), '#ff6a1a'),
    painted(new THREE.CylinderGeometry(0.105, 0.125, 0.1, 8).translate(0, 0.33, 0), '#f4f4f4'),
  ], BIGGER),
};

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
  return merged(parts.map((g) => painted(g, '#f2ede2')));
}
