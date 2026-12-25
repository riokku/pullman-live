import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dressed, gestureArms, peopleFinish, townspeople, walkCycle } from '../peopleKit';
import type { FightEffects, Ground } from './effects';
import type { Foe, Gift, GiftKind } from './fight';
import { clamp, smooth } from './poses';

/** Each treat: who brings it, what it's called, what it does, and its picture. */
export const TREATS: Record<GiftKind, { who: string; name: string; does: string; colour: string; picture: string }> = {
  peas: {
    who: 'nan', name: 'Nan’s sweet peas', does: 'Your bonks tie them up in vines', colour: '#f3a6cf',
    picture: '<svg viewBox="0 0 48 48"><path d="M24 45C22 33 14 30 13 21M24 45c1-12 1-16 0-25m0 25c2-11 10-15 11-23" fill="none" stroke="#4c8f34" stroke-width="3" stroke-linecap="round"/><path d="M5 17c-1-8 6-11 9-6 4-5 10-1 8 6-2 6-15 7-17 0z" fill="#e35fa4"/><path d="M26 18c-1-8 6-12 9-6 5-5 10 0 8 6-3 6-15 7-17 0z" fill="#a56cd6"/><path d="M15 12c-1-8 6-11 9-6 4-5 10-1 8 6-2 6-15 7-17 0z" fill="#ffc4de"/><path d="m18 34 12 0-3 6h-6z" fill="#f2b632"/></svg>',
  },
  espresso: {
    who: 'barista', name: 'Double espresso', does: 'Quicker feet, and a third dash', colour: '#ffd08a',
    picture: '<svg viewBox="0 0 48 48"><path d="M34 21h4c7 0 7 12-2 12h-3" fill="none" stroke="#fff3dc" stroke-width="3.500"/><path d="M8 18h27c0 12-4 20-13.500 20S8 30 8 18z" fill="#fff3dc"/><ellipse cx="21.500" cy="18" rx="13.500" ry="4" fill="#4a2411"/><ellipse cx="21.500" cy="41" rx="17" ry="3.500" fill="#c98a3e"/><path d="M17 11c-3-3 2-4 0-8m9 8c-3-3 2-4 0-8" fill="none" stroke="#fff3d6" stroke-width="2.600" stroke-linecap="round"/></svg>',
  },
  spring: {
    who: 'mechanic', name: 'Bouncy spring', does: 'Whoever you knock flies further', colour: '#9fdcf0',
    picture: '<svg viewBox="0 0 48 48"><path d="M12 38c0-5 24-3 24-8s-24-1-24-7 24-2 24-7-24-2-24-7" fill="none" stroke="#5f7486" stroke-width="7" stroke-linecap="round"/><path d="M12 38c0-5 24-3 24-8s-24-1-24-7 24-2 24-7-24-2-24-7" fill="none" stroke="#c9d8e4" stroke-width="3.500" stroke-linecap="round"/><rect x="8" y="38" width="32" height="6" rx="3" fill="#c5202f"/><rect x="8" y="3" width="32" height="6" rx="3" fill="#c5202f"/></svg>',
  },
};
const KINDS = Object.keys(TREATS) as GiftKind[];

/** One neighbour, the treat they hold out, and the card over it. */
interface Stand { person: THREE.InstancedMesh; treat: THREE.Mesh; card: HTMLElement; gift: Gift | null; since: number; leaving: boolean; /** How far across the screen (0 to 1). */ at: number }

/** The neighbours who turn up between waves, each holding out something silly. */
export class Neighbours {
  readonly group = new THREE.Group();
  /** The cards that say what each treat does, and the badges of those you've had. */
  readonly cards = document.createElement('div');
  readonly had = document.createElement('div');
  private readonly stands: Record<GiftKind, Stand>;
  private readonly vines: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly spot = new THREE.Vector3();

  constructor(private readonly ground: Ground, private readonly effects: FightEffects) {
    this.group.name = 'neighbours';
    this.cards.className = 'fight-treats';
    this.had.className = 'fight-had';
    const skin = new THREE.MeshLambertMaterial({ vertexColors: true });
    peopleFinish(skin);
    walkCycle(skin);
    gestureArms(skin);
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.06 });
    const stand = (kind: GiftKind): Stand => {
      const { who, name, does } = TREATS[kind], shape = dressed(townspeople().find((p) => p.name === who) ?? townspeople()[0]);
      shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(2), 2));
      shape.setAttribute('gesture', new THREE.InstancedBufferAttribute(new Float32Array(2), 2));
      const person = new THREE.InstancedMesh(shape, skin, 1), treat = new THREE.Mesh(SHAPES[kind](), paint), card = document.createElement('div');
      person.setMatrixAt(0, this.matrix.identity());
      person.castShadow = person.receiveShadow = treat.castShadow = true;
      person.frustumCulled = person.visible = treat.visible = false;
      card.innerHTML = `${TREATS[kind].picture}<strong>${name}</strong><span>${does}</span>`;
      card.hidden = true;
      this.cards.append(card);
      this.group.add(person, treat);
      return { person, treat, card, gift: null, since: 0, leaving: false, at: 0 };
    };
    this.stands = Object.fromEntries(KINDS.map((kind) => [kind, stand(kind)])) as Record<GiftKind, Stand>;
    this.vines = new THREE.InstancedMesh(vines(), paint, 20);
    this.vines.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.vines.frustumCulled = false;
    this.vines.count = 0;
    this.group.add(this.vines);
    this.group.traverse((o) => { o.raycast = () => {}; });
  }

  /** Up they pop. */
  offer(gifts: readonly Gift[]): void {
    for (const gift of gifts) {
      Object.assign(this.stands[gift.kind], { gift, since: 0, leaving: false });
      this.effects.dust(gift.x + gift.nx * 0.95, gift.z + gift.nz * 0.95, 0.9, 9, '#fff4e2');
    }
  }

  /** One's been taken: it flies up in a shower, and they all wave goodbye. */
  take(gift: Gift): void {
    const y = this.ground(gift.x, gift.z) + 1.3;
    this.effects.ring(gift.x, gift.z, 2.4);
    this.effects.spray('petal', gift.x, y, gift.z, 34, 5);
    this.effects.star(gift.x, y, gift.z, 1.1);
    for (const stand of Object.values(this.stands)) if (stand.gift) { stand.leaving = true; stand.since = 0; stand.card.hidden = true; }
    this.stands[gift.kind].treat.visible = false;
    const badge = document.createElement('div');
    badge.innerHTML = TREATS[gift.kind].picture;
    badge.title = TREATS[gift.kind].name;
    this.had.append(badge);
  }

  clear(all: boolean): void {
    for (const stand of Object.values(this.stands)) { stand.gift = null; stand.person.visible = stand.treat.visible = false; stand.card.hidden = true; }
    this.vines.count = 0;
    if (all) this.had.replaceChildren();
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera, foes: readonly Foe[]): void {
    for (const stand of Object.values(this.stands)) this.move(stand, dt, time, camera);
    this.wrap(foes);
    this.layCards();
  }

  /** The cards sit over the treats, side by side: never on top of each other or off the screen. */
  private layCards(): void {
    const shown = Object.values(this.stands).filter((s) => !s.card.hidden).sort((a, b) => a.at - b.at);
    if (!shown.length) return;
    const wide = shown[0].card.offsetWidth + 6, at = spaced(shown.map((s) => s.at * innerWidth), wide, innerWidth);
    shown.forEach((s, i) => { s.card.style.left = `${at[i].toFixed(1)}px`; });
  }

  private move(stand: Stand, dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { gift, person, treat, card } = stand;
    if (!gift) return;
    stand.since += dt;
    const t = stand.since, gone = stand.leaving ? smooth(1.5, 1.8, t) : 0;
    if (gone >= 1) { stand.gift = null; person.visible = false; return; }
    // Up with a bounce, facing you, and a wave on the way out.
    const up = clamp(t / 0.35), size = stand.leaving ? 1 - gone : 1 + 2.7 * (up - 1) ** 3 + 1.7 * (up - 1) ** 2, k = Math.max(0.01, size);
    const x = gift.x + gift.nx * 0.95, z = gift.z + gift.nz * 0.95, hop = stand.leaving ? 0.08 * Math.abs(Math.sin(time * 9)) : 0.015 * Math.sin(time * 3 + x);
    person.visible = true;
    person.position.set(x, this.ground(x, z) + hop, z);
    person.rotation.y = Math.atan2(-gift.nx, -gift.nz);
    person.scale.set(k, k, k);
    const wave = 2.5 + 0.35 * Math.sin(time * 14), offer = 1.25 + 0.06 * Math.sin(time * 3);
    (person.geometry.getAttribute('gesture') as THREE.InstancedBufferAttribute).setXY(0, stand.leaving ? wave : offer, stand.leaving ? 0.1 : offer).needsUpdate = true;
    if (stand.leaving) { treat.visible = false; return; }
    treat.visible = true;
    treat.position.set(gift.x, this.ground(gift.x, gift.z) + 1.22 + 0.08 * Math.sin(time * 2.6 + x), gift.z);
    treat.rotation.y = time * 1.4;
    treat.scale.setScalar(k);
    this.spot.set(gift.x, treat.position.y + 0.95, gift.z).project(camera);
    card.hidden = this.spot.z > 1 || t < 0.25;
    stand.at = this.spot.x * 0.5 + 0.5;
    card.style.top = `${clamp((0.5 - this.spot.y * 0.5) * 100, 24, 70)}%`;
  }

  /** Vines round everyone who's tied up. */
  private wrap(foes: readonly Foe[]): void {
    let n = 0;
    for (const f of foes) {
      if (!f.tangled || f.act !== 'stagger' || n >= this.vines.instanceMatrix.count) continue;
      const k = smooth(0, 0.16, f.t) * (1 - smooth(f.lasts - 0.15, f.lasts, f.t)), wriggle = 1 + 0.05 * Math.sin(f.t * 40);
      this.matrix.makeRotationY(f.id * 2.1 + 0.12 * Math.sin(f.t * 21)).scale(this.spot.set(k * wriggle, k, k * wriggle)).setPosition(f.x, this.ground(f.x, f.z) + f.y + 0.6, f.z);
      this.vines.setMatrixAt(n++, this.matrix);
    }
    this.vines.count = n;
    this.vines.visible = n > 0;
    this.vines.instanceMatrix.needsUpdate = true;
  }
}

/** Middles `wide` apart at least and within `room`, as near as can be to where they'd like to be (left to right). */
export function spaced(middles: readonly number[], wide: number, room: number): number[] {
  const at = [...middles];
  for (let round = 0; round < 12; round++) for (let i = 1; i < at.length; i++) {
    const over = wide - (at[i] - at[i - 1]);
    if (over > 0) { at[i - 1] -= over / 2; at[i] += over / 2; }
  }
  for (let i = 0; i < at.length; i++) at[i] = Math.max(at[i], wide * (i + 0.5));
  for (let i = at.length - 1, k = 0; i >= 0; i--, k++) at[i] = Math.min(at[i], room - wide * (k + 0.5));
  return at;
}

/* the treats, built from simple shapes */

const inked = (shape: THREE.BufferGeometry, colour: string): THREE.BufferGeometry => {
  const plain = shape.index ? shape.toNonIndexed() : shape, count = plain.getAttribute('position').count, c = new THREE.Color(colour), colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colours, i * 3);
  plain.deleteAttribute('uv');
  return plain.setAttribute('color', new THREE.BufferAttribute(colours, 3));
};
const ball = (x: number, y: number, z: number, r: number, colour: string, tall = 1) => inked(new THREE.SphereGeometry(r, 12, 9).scale(1, tall, 1).translate(x, y, z), colour);
/** A frilly sweet pea: two big petals behind, two folded in front. */
const blossom = (x: number, y: number, z: number, colour: string, pale: string): THREE.BufferGeometry[] => [ball(x - 0.035, y + 0.02, z, 0.055, colour, 1.1), ball(x + 0.035, y + 0.02, z, 0.055, colour, 1.1), ball(x, y - 0.015, z + 0.045, 0.036, pale), ball(x, y - 0.015, z - 0.045, 0.036, pale)];
const PETALS: readonly (readonly [string, string])[] = [['#e35fa4', '#ffd0e6'], ['#a56cd6', '#e2caf5'], ['#ffb3d4', '#fff0f7'], ['#f0567e', '#ffd3dc'], ['#fff0f7', '#ffd0e6']];

const SHAPES: Record<GiftKind, () => THREE.BufferGeometry> = {
  peas: () => {
    const parts: THREE.BufferGeometry[] = [inked(new THREE.CylinderGeometry(0.075, 0.095, 0.1, 16).translate(0, -0.12, 0), '#f2b632')];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, out = 0.052 * Math.sqrt(i), x = Math.cos(a) * out * 1.25, z = Math.sin(a) * out * 1.25, y = 0.2 - out * 0.45, stem = new THREE.CatmullRomCurve3([new THREE.Vector3(x * 0.25, -0.34, z * 0.25), new THREE.Vector3(x * 0.2, -0.12, z * 0.2), new THREE.Vector3(x, y, z)]);
      parts.push(inked(new THREE.TubeGeometry(stem, 8, 0.009, 5), '#5f9a3c'), ...blossom(x, y, z, ...PETALS[i % PETALS.length]));
    }
    return mergeGeometries(parts);
  },
  espresso: () => {
    const cup = [[0.075, -0.17], [0.1, -0.165], [0.135, -0.09], [0.16, 0.03], [0.165, 0.09], [0.15, 0.09], [0.14, 0.04]].map(([r, y]) => new THREE.Vector2(r, y));
    return mergeGeometries([
      inked(new THREE.LatheGeometry(cup, 28), '#fff3dc'),
      inked(new THREE.CylinderGeometry(0.146, 0.146, 0.012, 28).translate(0, 0.055, 0), '#5a2c14'),
      inked(new THREE.TorusGeometry(0.075, 0.017, 8, 20).scale(1, 0.75, 1).rotateY(0.12).translate(0.17, 0, 0), '#fff3dc'),
      inked(new THREE.TorusGeometry(0.148, 0.012, 6, 28).rotateX(Math.PI / 2).translate(0, -0.06, 0), '#1d747d'),
      inked(new THREE.CylinderGeometry(0.24, 0.13, 0.03, 28).translate(0, -0.19, 0), '#1d747d'),
      ball(0.2, -0.155, 0.07, 0.03, '#a8662f', 0.6),
    ]);
  },
  spring: () => {
    const turns = 5, coil = new THREE.CatmullRomCurve3(Array.from({ length: turns * 10 + 1 }, (_, i) => { const u = i / (turns * 10), a = u * turns * 2 * Math.PI; return new THREE.Vector3(Math.cos(a) * 0.12, -0.2 + 0.4 * u, Math.sin(a) * 0.12); }));
    const cap = (y: number) => [inked(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 28).translate(0, y, 0), '#c5202f'), inked(new THREE.TorusGeometry(0.168, 0.014, 6, 28).rotateX(Math.PI / 2).translate(0, y, 0), '#ffd34d')];
    return mergeGeometries([inked(new THREE.TubeGeometry(coil, 110, 0.024, 8), '#b9cad8'), ...cap(-0.23), ...cap(0.23)]);
  },
};

/** Loops of vine with leaves and flowers, sized to go round a Roly. */
function vines(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], lie = new THREE.Matrix4(), turn = new THREE.Euler();
  [[1.35, 0.2, 0.05], [1.75, 0.9, -0.2], [1.6, -0.75, 0.22]].forEach(([x, z, y], i) => {
    lie.makeRotationFromEuler(turn.set(x, 0, z)).setPosition(0, y, 0);
    parts.push(inked(new THREE.TorusGeometry(0.64, 0.035, 7, 40), i % 2 ? '#5f9a3c' : '#4c8f34').applyMatrix4(lie));
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + i, p = new THREE.Vector3(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0).applyMatrix4(lie);
      if (k % 2) parts.push(...blossom(p.x, p.y, p.z, ...PETALS[(k + i) % PETALS.length]).map((b) => b.translate(-p.x, -p.y, -p.z).scale(1.5, 1.5, 1.5).translate(p.x, p.y, p.z)));
      else parts.push(ball(p.x, p.y, p.z, 0.085, '#7fbf45', 0.45));
    }
  });
  return mergeGeometries(parts);
}
