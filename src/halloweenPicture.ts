import * as THREE from 'three';
import type { HouseDoor } from './buildings';
import { Crowd } from './crowd';
import { NIGHT_UNIFORM } from './dayNight';
import { litAfterDark } from './fourthPicture';
import { box, painter, Parts, tube } from './gameDayKit';
import { ANSWERING, type Block, COSTUMES, type Decoration, decorations, type Halloween as Showing, halloweenOn, halloweenPreview, SPOOKY, type Spooky, trickOrTreaters } from './halloween';
import { bulbPoints } from './holidays';
import { patchShader } from './shaderPatch';

const ORANGE = '#e27a22', DARK_ORANGE = '#c9641a', STEM = '#5d7a3a', BONE = '#efe8d6', BLACK = '#2b2833', PURPLE = '#6a4a95', GLOW = '#ffd24a', STONE = '#8d9092';
const UP = new THREE.Vector3(0, 1, 0);
/** Decorations are drawn within this of the camera (m), picked again each time it's moved this far, at most this many of a kind. */
const WITHIN = { phone: 110, computer: 260 }, MOVED = 25, MOST = 400;
/** A little bigger than life, to be seen from above, like the yards' other things. */
const BIGGER = 1.3;

/** Halloween round town: by itself on the day, or whenever its button's pressed. */
export class Halloween {
  /** To hide it all for a while (a fight). What shows and hides with the day itself is inside. */
  readonly group = new THREE.Group();
  onChange: (() => void) | null = null;
  private readonly decor = new THREE.Group();
  private readonly meshes = new Map<Spooky, THREE.InstancedMesh>();
  private things: { kind: Spooky; matrix: THREE.Matrix4; x: number; y: number; z: number }[] = [];
  private people: Crowd | null = null;
  private street: { doors: readonly HouseDoor[]; blocks: readonly Block[]; clear: (x: number, z: number) => boolean } | null = null;
  private asked: Showing | undefined = halloweenPreview(location.search);
  private today: Showing = { decorated: false, night: false };
  private peopleIn = false;
  private checkedAt = -Infinity;
  private readonly from = new THREE.Vector3(Infinity, Infinity, Infinity);

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean, private readonly scale: { value: number }, shadows: boolean) {
    this.group.name = 'halloween';
    this.decor.visible = false;
    this.group.add(this.decor);
    for (const kind of SPOOKY) {
      const mesh = new THREE.InstancedMesh(SHAPES[kind](), kind === 'grin' || kind === 'pumpkin' ? candlelit(painter()) : litAfterDark(painter()), MOST);
      mesh.name = `halloween-${kind}`;
      mesh.setColorAt(0, new THREE.Color('#ffffff'));
      (mesh.instanceColor!.array as Float32Array).fill(1);
      mesh.count = 0;
      mesh.frustumCulled = false; // always round the camera
      mesh.castShadow = mesh.receiveShadow = shadows;
      mesh.raycast = () => {};
      this.meshes.set(kind, mesh);
      this.decor.add(mesh);
    }
  }

  get on(): Showing { return this.asked ?? this.today; }

  /** The button: Halloween night, or nothing. */
  toggle(): void { this.asked = this.on.night ? { decorated: false, night: false } : { decorated: true, night: true }; this.show(); }

  /** The houses are built. `open` says whether nothing stands at a place; `clear` the same for people, who may stand on walks and driveways. */
  settle(doors: readonly HouseDoor[], blocks: readonly Block[], open: (x: number, z: number) => boolean, clear: (x: number, z: number) => boolean): void {
    this.street = { doors, blocks, clear };
    const all = decorations(doors, open);
    this.things = all.map((d) => {
      const y = this.groundAt(d.x, d.z), size = d.size * BIGGER;
      return { kind: d.kind, x: d.x, y, z: d.z, matrix: new THREE.Matrix4().compose(new THREE.Vector3(d.x, y, d.z), new THREE.Quaternion().setFromAxisAngle(UP, d.heading), new THREE.Vector3(size, size, size)) };
    });
    this.decor.add(this.candles(all.filter((d) => d.kind === 'pumpkin' || d.kind === 'grin')));
    this.from.setScalar(Infinity);
    this.show();
  }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }, camera: THREE.Vector3): void {
    if (this.group.visible) {
      if (this.on.night) this.people?.update(dt, view.x, view.z);
      if (this.on.decorated && this.from.distanceTo(camera) > MOVED) this.showNear(camera);
    }
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const was = this.on;
    this.today = halloweenOn(date);
    if (this.on.night !== was.night || this.on.decorated !== was.decorated) this.show();
  }

  private show(): void {
    if (this.on.night && this.peopleIn && this.street && !this.people) this.setUpPeople(this.street);
    this.decor.visible = this.on.decorated;
    if (this.people) this.people.group.visible = this.on.night;
    this.onChange?.();
  }

  private setUpPeople({ doors, blocks, clear }: NonNullable<typeof this.street>): void {
    const visitors = trickOrTreaters(doors, blocks, clear, this.phone);
    // Whoever answers the door is up on its step.
    const steps = doors.map((d) => ({ x: d.x + d.nx * ANSWERING, z: d.z + d.nz * ANSWERING, floor: d.floor }));
    const answering = visitors.filter((v) => v.act === 'serve');
    const floors = new Map(answering.map((v) => [`${v.x},${v.z}`, steps.find((s) => Math.hypot(s.x - v.x, s.z - v.z) < 0.1)?.floor]));
    this.people = new Crowd(visitors, (x, z) => floors.get(`${x},${z}`) ?? this.groundAt(x, z), { bucket: bucketShape(), torch: torchShape() }, 1031, Object.fromEntries(COSTUMES.map((name) => [name, COSTUME_SHAPES[name]()])));
    for (const material of new Set(this.people.cloth)) litAfterDark(material);
    this.group.add(this.people.group);
  }

  private showNear(camera: THREE.Vector3): void {
    this.from.copy(camera);
    const within = this.phone ? WITHIN.phone : WITHIN.computer, n = new Map<Spooky, number>();
    for (const t of this.things) {
      if (Math.hypot(t.x - camera.x, t.y - camera.y, t.z - camera.z) > within) continue;
      const i = n.get(t.kind) ?? 0;
      if (i >= MOST) continue;
      this.meshes.get(t.kind)!.setMatrixAt(i, t.matrix);
      n.set(t.kind, i + 1);
    }
    for (const [kind, mesh] of this.meshes) {
      mesh.count = n.get(kind) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The candle in every pumpkin: a glow you can see from far off after dark. */
  private candles(pumpkins: readonly Decoration[]): THREE.Points {
    const positions = pumpkins.flatMap((p) => { const out = 0.4 * p.size * BIGGER; return [p.x + Math.sin(p.heading) * out, this.groundAt(p.x, p.z) + 0.26 * p.size * BIGGER, p.z + Math.cos(p.heading) * out]; });
    const colours = pumpkins.flatMap(() => [1, 0.55, 0.12]);
    const points = bulbPoints({ positions: new Float32Array(positions), colours: new Float32Array(colours), phases: new Float32Array(pumpkins.map((_, i) => i * 2.3)) }, NIGHT_UNIFORM, this.scale, 0.05);
    points.name = 'halloween-candles';
    points.raycast = () => {};
    return points;
  }
}

/** Lets a pumpkin's carved face (its one bright yellow) shine after dark, and its skin glow a little. */
function candlelit<M extends THREE.Material>(material: M): M {
  patchShader(material, 'jack-o-lantern', (shader) => {
    shader.uniforms.uCandle = NIGHT_UNIFORM;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCandle;')
      .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += diffuseColor.rgb * mix(0.35, 1.6, smoothstep(0.4, 0.55, diffuseColor.g)) * uCandle;\n#include <lights_fragment_begin>');
  });
  return material;
}

const ball = (r: number, x: number, y: number, z: number, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);

/** A ribbed pumpkin 0.5 m high. */
function pumpkinBody(p: Parts, r = 0.3): Parts {
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; p.own(new THREE.SphereGeometry(r * 0.56, 6, 6).scale(1, 1.35, 1).translate(Math.sin(a) * r * 0.55, r * 0.74, Math.cos(a) * r * 0.55), i % 2 ? ORANGE : DARK_ORANGE); }
  return p.own(tube(0.03, 0.05, 0.14, 6, 0.01, r * 1.55, 0).rotateZ(-0.12), STEM);
}

/** A face cut in the front of something round, glowing: flat patches just proud of it. */
function face(p: Parts, y: number, z: number, size: number, grin: boolean): Parts {
  const tri = (x: number, at: number, w: number, h: number, way = 1) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([x - w, at - (h * way) / 2, z, x + w, at - (h * way) / 2, z, x, at + (h * way) / 2, z], 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Array<number>(6).fill(0), 2));
    shape.setIndex(way > 0 ? [0, 1, 2] : [0, 2, 1]);
    shape.computeVertexNormals();
    return shape;
  };
  for (const side of [-1, 1]) p.own(tri(side * 0.1 * size, y + 0.07 * size, 0.06 * size, 0.1 * size), GLOW);
  p.own(tri(0, y - 0.01 * size, 0.03 * size, 0.05 * size), GLOW);
  if (grin) for (let i = -2; i <= 2; i++) p.own(tri(i * 0.055 * size, y - (0.12 - 0.014 * i * i) * size, 0.035 * size, 0.075 * size, i % 2 ? 1 : -1), GLOW);
  else p.own(box(0.2 * size, 0.045 * size, 0.01, 0, y - 0.11 * size, z), GLOW);
  return p;
}

const SHAPES: Record<Spooky, () => THREE.BufferGeometry> = {
  pumpkin: () => face(pumpkinBody(new Parts()), 0.24, 0.345, 1, false).done(),
  grin: () => face(pumpkinBody(new Parts()), 0.24, 0.345, 1, true).done(),
  // Three ghosts holding hands in a ring: sheets on stakes.
  ghost: () => {
    const p = new Parts();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3, x = Math.sin(a) * 0.42, z = Math.cos(a) * 0.42;
      p.own(new THREE.CylinderGeometry(0.11, 0.3, 0.85, 7, 1, true).translate(x, 0.6, z), BONE).own(ball(0.16, x, 1.08, z), '#fbf7ec').own(tube(0.02, 0.02, 0.3, 4, x, 0.12, z), BLACK);
      for (const side of [-1, 1]) p.own(ball(0.028, x + Math.sin(a) * 0.14 + Math.cos(a) * side * 0.055, 1.11, z + Math.cos(a) * 0.14 - Math.sin(a) * side * 0.055, 5, 4), BLACK);
      const b = a + Math.PI / 3;
      p.own(tube(0.03, 0.03, 0.5, 4, 0, 0, 0).rotateZ(Math.PI / 2).rotateY(b).translate(Math.sin(b) * 0.24, 0.78, Math.cos(b) * 0.24), BONE);
    }
    return p.done();
  },
  // A few headstones with a hand coming up in front of one.
  graves: () => {
    const p = new Parts();
    for (const [x, z, h, lean] of [[-0.6, 0, 0.55, 0.08], [0.05, -0.15, 0.7, -0.05], [0.68, 0.05, 0.5, 0.14]]) {
      p.own(box(0.4, h, 0.1, 0, h / 2, 0).rotateZ(lean).translate(x, 0, z), STONE);
      p.own(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, h, 0).rotateZ(lean).translate(x, 0, z), STONE);
      p.own(box(0.22, 0.03, 0.01, 0, h * 0.85, 0.056).rotateZ(lean).translate(x, 0, z), '#5f6264').own(box(0.14, 0.03, 0.01, 0, h * 0.7, 0.056).rotateZ(lean).translate(x, 0, z), '#5f6264');
    }
    p.own(new THREE.SphereGeometry(0.24, 7, 4).scale(1, 0.3, 1).translate(0.05, 0, 0.45), '#6d4a34').own(tube(0.035, 0.045, 0.3, 5, 0.05, 0.16, 0.45), '#8aa06a');
    for (let i = 0; i < 4; i++) p.own(tube(0.014, 0.016, 0.13, 4, 0.05 + (i - 1.5) * 0.03, 0.36, 0.45).rotateZ((i - 1.5) * 0.02), '#8aa06a');
    return p.done();
  },
  // A hairy spider as big as a dog, with too many eyes.
  spider: () => {
    const p = new Parts().own(ball(0.4, 0, 0.5, -0.35), BLACK).own(ball(0.24, 0, 0.42, 0.2), '#3a3545').own(new THREE.SphereGeometry(0.12, 6, 5).scale(1, 0.5, 1.4).translate(0, 0.88, -0.4), PURPLE);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const way = side * (Math.PI / 2 + (i - 1.5) * -0.42), out = (d: number, y: number) => new THREE.Vector3(Math.sin(way) * d, y, Math.cos(way) * d + 0.05);
        for (const [a, b] of [[out(0.18, 0.42), out(0.62, 0.85)], [out(0.62, 0.85), out(1.1, 0)]]) {
          const along = b.clone().sub(a);
          p.own(new THREE.CylinderGeometry(0.03, 0.045, along.length(), 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), BLACK);
        }
      }
      for (const [x, y] of [[0.07, 0.5], [0.15, 0.45]]) p.own(ball(0.035, side * x, y, 0.41, 5, 4), '#ff5a3c');
    }
    return p.done();
  },
  // A skeleton sitting up with an arm in the air.
  skeleton: () => {
    const p = new Parts().own(ball(0.15, 0, 0.98, 0), BONE).own(box(0.14, 0.08, 0.14, 0, 0.84, 0.04), BONE).own(tube(0.025, 0.025, 0.6, 5, 0, 0.5, 0), BONE).own(box(0.28, 0.1, 0.14, 0, 0.16, 0), BONE);
    for (const side of [-1, 1]) p.own(ball(0.035, side * 0.055, 1, 0.13, 5, 4), BLACK).own(tube(0.03, 0.03, 0.5, 5, 0, 0, 0).rotateX(1.3).translate(side * 0.12, 0.17, 0.3), BONE).own(tube(0.028, 0.028, 0.4, 5, 0, 0, 0).translate(side * 0.16, 0.1, 0.55).rotateX(0.05), BONE).own(box(0.09, 0.06, 0.18, side * 0.16, 0.03, 0.62), BONE);
    for (const y of [0.45, 0.55, 0.65]) p.own(new THREE.TorusGeometry(0.15, 0.022, 4, 10).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(0, y, 0), BONE);
    p.own(box(0.42, 0.04, 0.05, 0, 0.75, 0), BONE).own(tube(0.025, 0.025, 0.55, 5, 0, 0, 0).rotateZ(-0.5).translate(0.34, 1, 0), BONE).own(ball(0.05, 0.47, 1.27, 0, 5, 4), BONE).own(tube(0.025, 0.025, 0.55, 5, 0, 0, 0).rotateZ(-0.25).translate(-0.27, 0.48, 0), BONE);
    return p.done();
  },
};

/** A pumpkin pail by its handle. */
function bucketShape(): THREE.BufferGeometry {
  const p = new Parts().own(tube(0.11, 0.085, 0.16, 9, 0, -0.2, 0.02), ORANGE).own(tube(0.1, 0.1, 0.01, 9, 0, -0.13, 0.02), '#5a2f14').own(new THREE.TorusGeometry(0.105, 0.009, 4, 10, Math.PI).translate(0, -0.12, 0.02), BLACK);
  for (const side of [-1, 1]) p.own(box(0.03, 0.03, 0.01, side * 0.035, -0.18, 0.118), BLACK);
  return p.own(box(0.07, 0.018, 0.01, 0, -0.235, 0.112), BLACK).own(ball(0.03, 0.03, -0.11, 0.04, 5, 4), '#d1463c').own(ball(0.03, -0.035, -0.115, 0, 5, 4), '#4f8fc9').done();
}

/** A parent's torch, lit. */
function torchShape(): THREE.BufferGeometry {
  return new Parts().own(tube(0.02, 0.02, 0.14, 6, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0, 0.06), BLACK).own(tube(0.04, 0.025, 0.05, 8, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0, 0.15), BLACK).own(tube(0.036, 0.036, 0.01, 8, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0, 0.18), '#fff3b0').done();
}

/** A pointed hat with a bent tip, its brim at `y`. */
function pointedHat(p: Parts, y: number, colour: string, band: string): Parts {
  return p.own(tube(0.225, 0.235, 0.015, 12, 0, y, 0.015), colour).own(tube(0.07, 0.15, 0.17, 9, 0, y + 0.09, 0), colour).own(new THREE.ConeGeometry(0.07, 0.18, 8).rotateX(-0.35).translate(0, y + 0.25, -0.025), colour).own(tube(0.142, 0.154, 0.035, 9, 0, y + 0.025, 0), band);
}
/** A cape down the back, from the shoulders to the knees. */
const cape = (p: Parts, colour: string, long = 0.5) => p.own(new THREE.CylinderGeometry(0.12, 0.235, long, 9, 1, true, Math.PI * 0.55, Math.PI * 0.9).translate(0, 0.72 - long / 2, -0.005), colour);

/** The costumes, each made for someone 1 m tall facing +z. */
const COSTUME_SHAPES: Record<(typeof COSTUMES)[number], () => THREE.BufferGeometry> = {
  // A bed sheet with holes cut for the eyes.
  ghost: () => {
    const p = new Parts().own(new THREE.SphereGeometry(0.185, 11, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.845, 0), '#fbf7ec').own(new THREE.CylinderGeometry(0.185, 0.3, 0.68, 11, 1, true).translate(0, 0.505, 0), BONE);
    for (const side of [-1, 1]) p.own(ball(0.034, side * 0.065, 0.85, 0.172, 6, 5), BLACK);
    return p.done();
  },
  witch: () => cape(pointedHat(new Parts(), 0.89, '#3a3347', PURPLE), '#3a3347', 0.55).done(),
  wizard: () => {
    const p = cape(pointedHat(new Parts(), 0.89, '#35569c', '#e0b23c'), '#35569c', 0.6);
    for (const [x, y, z] of [[0.06, 1.05, 0.085], [-0.05, 1.11, 0.07], [0.1, 0.45, -0.19], [-0.08, 0.35, -0.21], [0, 0.55, -0.175]]) p.own(ball(0.016, x, y, z, 5, 4), GLOW);
    return p.done();
  },
  // A stuffed pumpkin with arms and legs sticking out, and a stalk for a hat.
  pumpkin: () => {
    const p = new Parts();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.own(new THREE.SphereGeometry(0.13, 6, 6).scale(1, 1.5, 1).translate(Math.sin(a) * 0.14, 0.5, Math.cos(a) * 0.14), i % 2 ? ORANGE : DARK_ORANGE); }
    face(p, 0.5, 0.285, 0.95, true);
    return p.own(tube(0.15, 0.17, 0.05, 9, 0, 0.985, 0), STEM).own(tube(0.02, 0.035, 0.1, 6, 0, 1.05, 0).rotateZ(0.1), '#4b6330').done();
  },
  // Ears and a pair of scalloped wings.
  bat: () => {
    const p = new Parts();
    for (const side of [-1, 1]) {
      p.own(new THREE.ConeGeometry(0.045, 0.13, 5).rotateZ(-side * 0.25).translate(side * 0.1, 1.02, 0), BLACK);
      for (const [i, far] of [0.16, 0.28, 0.4].entries()) p.own(new THREE.ConeGeometry(0.085, 0.36 - i * 0.07, 4).scale(1, 1, 0.12).rotateZ(Math.PI + side * 0.12 * i).translate(side * far, 0.6 + i * 0.045, -0.12), i % 2 ? '#463f58' : '#3a3347');
      p.own(box(0.42, 0.03, 0.025, 0, 0, 0).rotateZ(side * 0.25).translate(side * 0.25, 0.8, -0.12), BLACK);
    }
    return p.done();
  },
  // A red cape and a mask.
  hero: () => cape(new Parts(), '#c8402f', 0.58).own(box(0.24, 0.05, 0.03, 0, 0.87, 0.125), '#2f6fb5').own(tube(0.13, 0.13, 0.035, 9, 0, 0.73, 0), '#c8402f').done(),
  // A proper Pullman costume: a big green lentil.
  lentil: () => new Parts().own(new THREE.SphereGeometry(0.34, 14, 9).scale(1, 1, 0.52).translate(0, 0.5, 0), '#9a9a45').own(new THREE.TorusGeometry(0.335, 0.018, 5, 20).translate(0, 0.5, 0), '#7d8038')
    .own(tube(0.13, 0.15, 0.05, 9, 0, 0.99, 0), '#7d8038').own(new THREE.SphereGeometry(0.06, 6, 4).scale(1.5, 0.35, 0.8).rotateZ(0.5).translate(0.06, 1.06, 0), STEM).done(),
  // A cougar: ears and a long tail.
  cougar: () => {
    const p = new Parts(), fur = '#c08a52';
    for (const side of [-1, 1]) p.own(ball(0.05, side * 0.1, 1, 0, 6, 5), fur).own(ball(0.028, side * 0.1, 1, 0.032, 5, 4), '#e8c49a');
    p.own(new THREE.TorusGeometry(0.125, 0.018, 4, 10, Math.PI).translate(0, 0.9, 0), fur);
    for (let i = 0; i < 6; i++) p.own(ball(0.034, 0.04 * Math.sin(i), 0.4 - 0.05 * i + 0.016 * i * i, -0.13 - 0.05 * i, 6, 5), i === 5 ? '#4a3222' : fur);
    return p.done();
  },
};
