import * as THREE from 'three';
import { Crowd } from './crowd';
import { NIGHT_UNIFORM } from './dayNight';
import { Fireworks } from './fireworks';
import { BAND, CHAIRS, fireworksOn, FOODS, foodStalls, fourthOn, fourthPreview, LAWN, LET_OFF, merrymakers, type Picnic, picnics, STAGE } from './fourth';
import { box, painter, Parts, tube } from './gameDayKit';
import { bulbPoints } from './holidays';
import { canopyShape, guitarShape, signPaint, signShape } from './marketPicture';
import { discOnGround } from './ribbons';
import { patchShader } from './shaderPatch';
import type { Terrain } from './terrain';

const RED = '#c8313f', WHITE = '#f6f1e6', BLUE = '#2f4f8f', WOOD = '#a87c50';
/** Each blanket's two colours. */
const BLANKETS = [[RED, WHITE], [BLUE, WHITE], ['#d9a53c', '#b8503c'], ['#4f8a5b', WHITE]] as const;
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** The Fourth of July: on by itself on the day, or whenever its button's pressed. */
export class FourthOfJuly {
  /** To hide it all for a while (a fight). What shows and hides with the day itself is inside. */
  readonly group = new THREE.Group();
  /** What a car can't drive through, while it's on. Filled in once it's set up. */
  readonly solid: { x: number; z: number; r: number }[] = [];
  /** Called when it's switched on or off. */
  onChange: (() => void) | null = null;
  /** Called once, when it's first set up. */
  onBuilt: (() => void) | null = null;
  private readonly things = new THREE.Group();
  readonly fireworks: Fireworks;
  private asked: boolean | undefined = fourthPreview(location.search);
  private today = false;
  private crowd: Crowd | null = null;
  private sparklers: THREE.Points | null = null;
  private children: number[] = [];
  private peopleIn = false;
  private checkedAt = -Infinity;
  private readonly p = new THREE.Vector3();

  /** `clear` says whether nothing stands within `r` of a place; `scale` is as the street lights'. */
  constructor(private readonly terrain: Terrain, private readonly clear: (x: number, z: number, r: number) => boolean, private readonly phone: boolean, private readonly scale: { value: number }) {
    this.group.name = 'fourth-of-july';
    this.fireworks = new Fireworks(phone, scale);
    this.fireworks.group.position.set(LET_OFF.x, terrain.heightAt(LET_OFF.x, LET_OFF.z), LET_OFF.z);
    this.things.visible = false;
    this.group.add(this.things, this.fireworks.group);
  }

  get on(): boolean { return this.asked ?? this.today; }

  toggle(): void { this.asked = !this.on; this.show(); }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time and how dark it is. `view` is where people are looking. */
  update(date: Date, night: number, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible && this.crowd) {
      this.crowd.update(dt, view.x, view.z);
      const at = this.sparklers!.geometry.getAttribute('position') as THREE.BufferAttribute;
      this.children.forEach((who, i) => { this.crowd!.heldAt(who, 0.36, this.p); at.setXYZ(i, this.p.x, this.p.y, this.p.z); });
      at.needsUpdate = true;
    }
    // Asked for, they go up for as long as it's dark; on the day, by the clock.
    this.fireworks.update(dt, this.on && night > 0.5 && (this.asked === true || fireworksOn(date)));
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    this.today = fourthOn(date);
    if (this.things.visible !== this.on) this.show();
  }

  private show(): void {
    if (this.on && this.peopleIn && !this.crowd) this.setUp();
    this.things.visible = this.on;
    this.onChange?.();
  }

  private setUp(): void {
    const { terrain } = this, groundAt = (x: number, z: number) => terrain.heightAt(x, z), c = new THREE.Color();
    const spots = picnics(this.clear, this.phone), stalls = foodStalls(this.clear), place = (x: number, z: number, turn: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(UP, turn), ONE);
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, at: readonly THREE.Matrix4[], colour: (i: number) => string = () => '#ffffff') => {
      const mesh = new THREE.InstancedMesh(shape, litAfterDark(material), at.length);
      at.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(colour(i))); });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => {};
      this.things.add(mesh);
      return mesh;
    };
    many(stageShape(), painter(), [place(STAGE.x, STAGE.z, 0)]);
    BLANKETS.forEach((colours, look) => {
      const mine = spots.filter((s) => s.look === look);
      if (mine.length) many(blanketShape(colours), painter(), mine.map((s) => tilted(s, groundAt)));
    });
    const chairs = spots.flatMap((s) => CHAIRS.map((k) => place(s.x + Math.cos(s.turn) * k.x + Math.sin(s.turn) * k.z, s.z - Math.sin(s.turn) * k.x + Math.cos(s.turn) * k.z, Math.PI + s.turn + k.turn)));
    many(chairShape(), painter(), chairs, (i) => [BLUE, RED, '#4f8a5b', '#d9a53c'][Math.floor(i / 2) % 4]);
    const at = stalls.map((s) => place(s.x, s.z, s.heading));
    many(canopyShape(), painter(), at, (i) => [RED, BLUE][i % 2]);
    many(counterShape(), painter(), at, (i) => [BLUE, RED][i % 2]);
    const signs = many(signShape(), signPaint(FOODS, [BLUE, RED]), at);
    signs.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(stalls.map((s) => s.food)), 1));
    // Strings of lights down both sides of the lawn and across behind the food.
    const poles = lightPoles(this.clear);
    many(poleShape(), painter(), poles.map(({ x, z }) => place(x, z, 0)));
    this.things.add(this.lights(poles, groundAt), this.glow(terrain));

    const goers = merrymakers(spots, stalls, this.phone);
    const onStage = (x: number, z: number) => groundAt(x, z) + (Math.abs(x - STAGE.x) < STAGE.wide / 2 && Math.abs(z - STAGE.z) < STAGE.deep / 2 ? groundAt(STAGE.x, STAGE.z) - groundAt(x, z) + STAGE.high : 0);
    this.crowd = new Crowd(goers, onStage, { guitar: guitarShape(), lemonade: lemonadeShape(), sparkler: sparklerShape(), flag: flagShape() }, 76);
    for (const material of new Set(this.crowd.cloth)) litAfterDark(material);
    this.things.add(this.crowd.group);
    this.children = goers.flatMap((g, i) => (g.held === 'sparkler' ? [i] : []));
    const n = this.children.length;
    this.sparklers = bulbPoints({ positions: new Float32Array(n * 3), colours: new Float32Array(n * 3).map((_, i) => [1, 0.85, 0.5][i % 3]), phases: new Float32Array(n).map((_, i) => i * 1.7) }, NIGHT_UNIFORM, this.scale, 0.4);
    this.things.add(this.sparklers);
    this.solid.push({ x: STAGE.x - 2, z: STAGE.z, r: 2.4 }, { x: STAGE.x + 2, z: STAGE.z, r: 2.4 }, ...stalls.map(({ x, z }) => ({ x, z, r: 1.5 })), ...spots.map(({ x, z }) => ({ x, z: z + 0.5, r: 1.1 })), ...goers.slice(BAND).filter((g) => g.act === 'dance').map(({ x, z }) => ({ x, z, r: 0.4 })));
    this.onBuilt?.();
  }

  private lights(poles: readonly { x: number; z: number }[], groundAt: (x: number, z: number) => number): THREE.Points {
    const positions: number[] = [], colours: number[] = [], phases: number[] = [], warm = new THREE.Color('#ffd9a0');
    for (let i = 1; i < poles.length; i++) {
      const a = poles[i - 1], b = poles[i], long = Math.hypot(a.x - b.x, a.z - b.z), n = Math.round(long / 1.1);
      if (long > 16) continue;
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        positions.push(x, groundAt(a.x, a.z) * (1 - t) + groundAt(b.x, b.z) * t + 3.9 - 2.4 * t * (1 - t), z);
        colours.push(warm.r, warm.g, warm.b); phases.push(k * 0.9 + i);
      }
    }
    return bulbPoints({ positions: new Float32Array(positions), colours: new Float32Array(colours), phases: new Float32Array(phases) }, NIGHT_UNIFORM, this.scale, 0.2);
  }

  /** Warm light on the grass from the strings and the stage. */
  private glow(terrain: Terrain): THREE.Mesh {
    const x = (LAWN.x0 + LAWN.x1) / 2, z = (STAGE.z + 246) / 2, radius = 36, disc = discOnGround(terrain, x, z, radius), positions: number[] = [], share: number[] = [];
    disc.xs.forEach((px, i) => { positions.push(px, disc.ys[i] + 0.09, disc.zs[i]); share.push(Math.hypot(px - x, disc.zs[i] - z) / radius); });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('share', new THREE.Float32BufferAttribute(share, 1));
    geometry.setIndex([...disc.triangles]);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uNight: NIGHT_UNIFORM }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute float share; varying float vShare; void main() { vShare = share; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uNight; varying float vShare; void main() { float a = 1.0 - vShare * vShare; gl_FragColor = vec4(vec3(0.3, 0.2, 0.06) * a * a * uNight, 1.0); }',
    }));
    mesh.raycast = () => {};
    return mesh;
  }
}

/** Lets something catch the warm light of the lamps after dark. */
export function litAfterDark<M extends THREE.Material>(material: M): M {
  patchShader(material, 'party-lights', (shader) => {
    shader.uniforms.uPartyNight = NIGHT_UNIFORM;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPartyNight;')
      .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * 0.42 * uPartyNight;\n#include <lights_fragment_begin>');
  });
  return material;
}

/** Poles round the lawn for the strings of lights, in order along them, skipping any a tree's in the way of. */
function lightPoles(clear: (x: number, z: number, r: number) => boolean): { x: number; z: number }[] {
  const { x0, x1 } = LAWN, poles: { x: number; z: number }[] = [];
  for (let z = 200; z <= 240; z += 10) poles.push({ x: x0 - 2, z });
  for (let x = x0 + 10; x < x1; x += 11) poles.push({ x, z: 241 });
  for (let z = 240; z >= 200; z -= 10) poles.push({ x: x1 + 2, z });
  return poles.filter(({ x, z }) => clear(x, z, 0.4));
}

/** A blanket lying on the slope of the lawn. */
export function tilted(s: Picnic, groundAt: (x: number, z: number) => number): THREE.Matrix4 {
  const slopeX = (groundAt(s.x + 1, s.z) - groundAt(s.x - 1, s.z)) / 2, slopeZ = (groundAt(s.x, s.z + 1) - groundAt(s.x, s.z - 1)) / 2;
  const lie = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-slopeX, 1, -slopeZ).normalize());
  return new THREE.Matrix4().compose(new THREE.Vector3(s.x, groundAt(s.x, s.z) + 0.07, s.z), lie.multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.turn)), ONE);
}

/** The stage: a deck with bunting along its front, a roof on a frame, speakers, drums and microphones. */
function stageShape(): THREE.BufferGeometry {
  const p = new Parts(), { wide, deep, high } = STAGE, w = wide / 2, d = deep / 2, roof = high + 3.6;
  p.own(box(wide, high, deep, 0, high / 2, 0), '#7c6a58').own(box(wide + 0.1, 0.08, deep + 0.1, 0, high, 0), WOOD);
  for (const x of [-w, w]) for (const z of [-d, d]) p.own(box(0.14, 3.6, 0.14, x, high + 1.8, z), '#8b8f94');
  p.own(box(wide + 0.9, 0.16, deep + 0.9, 0, roof, 0), BLUE).own(box(wide + 0.92, 0.34, 0.08, 0, roof - 0.2, d + 0.44), WHITE);
  for (let i = 0; i < 9; i++) p.own(starAt(-w + 0.5 + i * (wide - 1) / 8, roof - 0.2, d + 0.5), [RED, BLUE][i % 2]);
  p.own(box(wide, 3.4, 0.06, 0, high + 1.75, -d), '#31456e');
  // Fans of red, white and blue along the front.
  for (let i = 0; i < 5; i++) for (const [r, colour, z] of [[0.78, RED, 0.06], [0.54, WHITE, 0.075], [0.3, BLUE, 0.09]] as const) {
    p.own(new THREE.CircleGeometry(r, 14, Math.PI, Math.PI).translate(-w + 0.8 + i * 1.6, high - 0.02, d + z), colour);
  }
  for (const side of [-1, 1]) p.own(box(0.8, 1.5, 0.7, side * (w - 0.5), high + 0.75, d - 0.5), '#2c2d31').own(tube(0.26, 0.26, 0.03, 12, 0, 0, 0).rotateX(Math.PI / 2).translate(side * (w - 0.5), high + 0.45, d - 0.14), '#4d4f55').own(tube(0.17, 0.17, 0.03, 12, 0, 0, 0).rotateX(Math.PI / 2).translate(side * (w - 0.5), high + 1.05, d - 0.14), '#4d4f55');
  for (const [x, z] of [[0, 1.65], [-2.3, 0.95], [2.3, 1.35]]) p.own(tube(0.015, 0.015, 1.3, 5, x, high + 0.65, z), '#2c2d31').own(new THREE.SphereGeometry(0.05, 7, 5).translate(x, high + 1.33, z - 0.04), '#4d4f55').own(tube(0.16, 0.16, 0.03, 8, x, high + 0.03, z), '#2c2d31');
  drumKit(p, high, RED);
  return p.done();
}

/** A drum kit on a deck `high` up. */
export function drumKit(p: Parts, high: number, colour: string): void {
  const drum = (r: number, tall: number, x: number, y: number, z: number) => p.own(tube(r, r, tall, 12, x, high + y, z), colour).own(tube(r * 1.01, r * 1.01, 0.02, 12, x, high + y + tall / 2, z), WHITE);
  p.own(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 14).rotateX(Math.PI / 2).translate(0.4, high + 0.36, -0.55), colour).own(new THREE.CylinderGeometry(0.31, 0.31, 0.42, 14).rotateX(Math.PI / 2).translate(0.4, high + 0.36, -0.55), WHITE);
  drum(0.18, 0.18, 0.05, 0.72, -0.75); drum(0.2, 0.2, 0.78, 0.68, -0.75); drum(0.24, 0.34, 1.05, 0.5, -1.1);
  for (const [x, z] of [[-0.4, -0.95], [1.3, -0.7]]) p.own(tube(0.24, 0.24, 0.012, 12, x, high + 1.05, z), '#e0b44a').own(tube(0.012, 0.012, 1, 4, x, high + 0.52, z), '#8b8f94');
}

function starAt(x: number, y: number, z: number): THREE.BufferGeometry {
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.055 : 0.13, a = (i * Math.PI) / 5 + Math.PI / 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ShapeGeometry(star).translate(x, y, z);
}

/** A checked blanket with a hamper, watermelon and a cool box on. */
export function blanketShape([a, b]: readonly [string, string]): THREE.BufferGeometry {
  const p = new Parts(), n = 6, each = 1.9 / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) p.own(box(each, 0.02, each, -0.95 + each * (i + 0.5), 0, -0.95 + each * (k + 0.5)), (i + k) % 2 ? a : b);
  p.own(box(0.46, 0.24, 0.32, -0.5, 0.14, 0.1), '#b98a50').own(box(0.48, 0.04, 0.34, -0.5, 0.27, 0.1), WOOD).own(new THREE.TorusGeometry(0.16, 0.018, 4, 9, Math.PI).translate(-0.5, 0.28, 0.1), WOOD);
  for (let i = 0; i < 3; i++) p.own(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(i * 0.4).translate(0.15 + i * 0.17, 0.02, -0.35), '#3f7a4c').own(new THREE.CylinderGeometry(0.145, 0.145, 0.055, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(i * 0.4).translate(0.15 + i * 0.17, 0.02, -0.35), '#e2525c');
  p.own(tube(0.13, 0.13, 0.015, 9, 0.55, 0.03, 0.35), WHITE).own(tube(0.12, 0.1, 0.05, 9, 0.55, 0.06, 0.35), '#d99a4b').own(tube(0.1, 0.07, 0.26, 8, 0.1, 0.14, 0.45), '#f0d660');
  return p.done();
}

/** A folding lawn chair, facing +z, its cloth in its instance's colour. */
export function chairShape(): THREE.BufferGeometry {
  const p = new Parts().dyed(box(0.52, 0.04, 0.46, 0, 0.4, 0)).dyed(box(0.52, 0.58, 0.04, 0, 0, 0).rotateX(-0.22).translate(0, 0.68, -0.28));
  for (const x of [-0.28, 0.28]) { p.own(box(0.03, 0.03, 0.5, x, 0.6, -0.02), '#c9ccd0'); for (const z of [-0.2, 0.2]) p.own(box(0.03, 0.6, 0.03, x, 0.3, z), '#c9ccd0'); }
  return p.done();
}

/** A food stall's counter and its warming trays, with a pennant each side. */
export function counterShape(): THREE.BufferGeometry {
  const p = new Parts().dyed(box(2.5, 0.84, 0.6, 0, 0.42, 1.08)).own(box(2.6, 0.06, 0.72, 0, 0.87, 1.08), WHITE);
  for (let i = 0; i < 3; i++) p.own(box(0.5, 0.1, 0.34, -0.8 + i * 0.62, 0.95, 1), '#b9c0c4').own(box(0.44, 0.03, 0.28, -0.8 + i * 0.62, 1.01, 1), ['#c98a48', '#e0b577', '#b5482f'][i]);
  return p.own(tube(0.12, 0.12, 0.34, 9, 0.98, 1.07, 1.05), '#f0d660').own(box(0.9, 0.9, 0.55, -0.6, 0.45, -0.9), '#8b8f94').own(box(0.8, 0.5, 0.5, 0.6, 0.25, -0.9), WHITE).done();
}

function poleShape(): THREE.BufferGeometry { return new Parts().own(tube(0.045, 0.06, 4, 6, 0, 2, 0), WOOD).own(new THREE.ConeGeometry(0.16, 0.36, 3).scale(1, 1, 0.1).rotateZ(-Math.PI / 2).translate(0.22, 3.75, 0), RED).done(); }
function lemonadeShape(): THREE.BufferGeometry { return new Parts().own(tube(0.045, 0.034, 0.13, 8, 0, 0.03, 0.03), '#f0d660').own(tube(0.047, 0.047, 0.015, 8, 0, 0.095, 0.03), WHITE).own(tube(0.006, 0.006, 0.12, 4, 0.01, 0.14, 0.03), RED).done(); }
function sparklerShape(): THREE.BufferGeometry { return new Parts().own(tube(0.006, 0.006, 0.34, 4, 0, 0.18, 0), '#6b6e73').own(new THREE.OctahedronGeometry(0.035).translate(0, 0.36, 0), '#ffe9a8').done(); }

/** A little flag on a stick. */
function flagShape(): THREE.BufferGeometry {
  const p = new Parts().own(tube(0.008, 0.008, 0.5, 4, 0, 0.2, 0.02), WOOD);
  for (let i = 0; i < 7; i++) p.own(box(0.3, 0.026, 0.008, 0.155, 0.43 - i * 0.026, 0.02), i % 2 ? WHITE : RED);
  return p.own(box(0.13, 0.104, 0.011, 0.07, 0.391, 0.02), BLUE).done();
}
