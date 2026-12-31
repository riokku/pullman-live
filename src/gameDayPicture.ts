import * as THREE from 'three';
import { DETAIL_TIME } from './details';
import { merged, painted } from './drive/scenery';
import { fanSeats, gameDayPreview, homeGameOn, type HomeGame, STADIUM, tailgateSpots } from './gameDay';
import type { ParkingSpace } from './parkedCars';
import { buildPeople, gestureArms, townspeople, peopleFinish, walkCycle } from './peopleKit';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { paintByInstance } from './trafficCars';

/** Crimson and gray, with a little cream: no logos. */
const CRIMSON = ['#a6192e', '#8c1527', '#bd2239'], GRAY = ['#7d8186', '#a3a7ab'], CREAM = '#f6ecd8';
const OTHERS = ['#2f5d8a', '#2f2a2a', '#d9a441', '#4f7a4a'];
const CANOPY = 2.7, CANOPY_HIGH = 2.15, POLE = 4.6;
/** The flags along the top of the north stand: their row, and where it starts and ends (metres). */
const RIM = { z: -166.6, from: 1224, to: 1330, every: 9.5, high: 5 };
const HOW_MANY = { fans: 9000, tailgates: 60 }, ON_PHONES = { fans: 3200, tailgates: 26 };

interface Pole { x: number; y: number; z: number; turn: number; high: number }

/** Shirts in the stands: mostly crimson. */
function shirt(random: () => number): string {
  const r = random(), pick = (from: readonly string[]) => from[Math.floor(random() * from.length)];
  return r < 0.66 ? pick(CRIMSON) : r < 0.82 ? pick(GRAY) : r < 0.92 ? CREAM : pick(OTHERS);
}

/** Game day at Martin Stadium: the stands full of fans doing the wave, flags along the rim, and tailgates in the lots. Built the first time it's wanted. */
export class GameDay {
  /** To hide it all for a while (a fight). What shows and hides with game day itself is inside. */
  readonly group = new THREE.Group();
  private readonly things = new THREE.Group();
  /** Someone's pressed the button: on or off, whatever the date. */
  private asked: boolean | undefined = gameDayPreview(location.search);
  private town: THREE.Mesh | null = null;
  private lots: { spaces: readonly ParkingSpace[]; cars: readonly { x: number; z: number }[] } | null = null;
  private seated = false;
  private pitched = false;
  private checkedAt = -Infinity;
  game: HomeGame | null = null;
  /** Called when it's switched on or off. */
  onChange: (() => void) | null = null;
  /** Called with where the tailgates are, once they're up. */
  onTailgates: ((spots: readonly ParkingSpace[]) => void) | null = null;

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean) {
    this.group.name = 'game-day';
    this.group.add(this.things);
    this.things.visible = false;
  }

  get on(): boolean { return this.asked ?? !!this.game; }

  toggle(): void { this.asked = !this.on; this.show(); }

  /** The stadium's model is in. */
  stadiumReady(town: THREE.Mesh): void { this.town = town; this.show(); }

  /** The parking lots have their cars. */
  lotsReady(spaces: readonly ParkingSpace[], cars: readonly { x: number; z: number }[]): void { this.lots = { spaces, cars }; this.show(); }

  /** Call each frame with the map's time: it comes on by itself on the day of a home game. */
  update(date: Date): void {
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const game = homeGameOn(date);
    if (game === this.game && this.things.visible === this.on) return;
    this.game = game;
    this.show();
  }

  private show(): void {
    if (this.on) {
      if (this.town && !this.seated) { this.seated = true; this.fillStands(this.town); }
      if (this.lots && !this.pitched) { this.pitched = true; this.tailgate(this.lots.spaces, this.lots.cars); }
    }
    this.things.visible = this.on;
    this.onChange?.();
  }

  private fillStands(town: THREE.Mesh): void {
    const ray = new THREE.Raycaster(), random = seededRandom(1916), field = this.groundAt(STADIUM.x, STADIUM.z);
    ray.firstHitOnly = true;
    ray.ray.direction.set(0, -1, 0);
    const top = (x: number, z: number) => { ray.ray.origin.set(x, field + 120, z); return ray.intersectObject(town, false)[0]?.point.y ?? null; };
    const seats = fanSeats(top, field, random, this.phone ? ON_PHONES.fans : HOW_MANY.fans);
    const shape = fanShape(), fans = new THREE.InstancedMesh(shape, fanPaint(), Math.max(1, seats.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const cheer = new Float32Array(seats.length * 2);
    // (Fewer of them on a phone, each a bit bigger, to fill the same stands.)
    const wide = this.phone ? 1.35 : 1;
    seats.forEach((seat, i) => {
      const size = 0.9 + random() * 0.2;
      fans.setMatrixAt(i, m.compose(new THREE.Vector3(seat.x, seat.y, seat.z), q.setFromAxisAngle(up, seat.heading + (random() - 0.5) * 0.5), new THREE.Vector3(size * wide, size, size * wide)));
      fans.setColorAt(i, c.set(shirt(random)));
      cheer[i * 2] = seat.round; cheer[i * 2 + 1] = random();
    });
    fans.count = seats.length;
    shape.setAttribute('cheer', new THREE.InstancedBufferAttribute(cheer, 2));
    fans.name = 'fans';
    fans.computeBoundingSphere();
    this.things.add(fans);
    const poles: Pole[] = [];
    for (let x = RIM.from; x <= RIM.to; x += RIM.every) { const y = top(x, RIM.z); if (y !== null && y - field > 15) poles.push({ x, y: y - 0.3, z: RIM.z, turn: 0, high: RIM.high }); }
    this.fly(poles);
  }

  private tailgate(spaces: readonly ParkingSpace[], cars: readonly { x: number; z: number }[]): void {
    const spots = tailgateSpots(spaces, cars, this.phone ? ON_PHONES.tailgates : HOW_MANY.tailgates), random = seededRandom(2027), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), one = new THREE.Vector3(1, 1, 1);
    if (!spots.length) return;
    const tents = new THREE.InstancedMesh(tentShape(), painter(), spots.length);
    // (Only people whose clothes can be dyed crimson and gray, and the one who's a fan already.)
    const looks = townspeople().flatMap((person, look) => (person.garment || person.name === 'fan' ? [look] : []));
    const shapes = buildPeople('near'), guests: { look: number; at: THREE.Matrix4; shirt: string; arms: [number, number] }[] = [], poles: Pole[] = [];
    spots.forEach((s, i) => {
      const heading = Math.atan2(s.inX, s.inZ), y = this.groundAt(s.x, s.z), q = new THREE.Quaternion().setFromAxisAngle(up, heading);
      tents.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(s.x, y, s.z), q, one));
      tents.setColorAt(i, c.set([CRIMSON[0], CREAM, CRIMSON[0], GRAY[0]][i % 4]));
      if (i % 2 === 0) poles.push({ x: s.x + s.inX * 1.7 + s.inZ * 1.15, y, z: s.z + s.inZ * 1.7 - s.inX * 1.15, turn: random() * 0.5, high: POLE });
      // Two or three round the table, one now and then with an arm up.
      for (let k = 0, n = 2 + Math.floor(random() * 2); k < n; k++) {
        const side = [[-0.85, -0.5], [0.9, 0.1], [-0.2, -1.55]][k], x = s.x + s.inZ * side[0] + s.inX * side[1], z = s.z - s.inX * side[0] + s.inZ * side[1];
        const facing = Math.atan2(s.x - x, s.z - z) + (random() - 0.5) * 0.7, cheering = random() < 0.3;
        guests.push({ look: looks[Math.floor(random() * looks.length)], at: new THREE.Matrix4().compose(new THREE.Vector3(x, this.groundAt(x, z) + 0.03, z), new THREE.Quaternion().setFromAxisAngle(up, facing), one), shirt: shirt(random), arms: [cheering ? 2.7 : 0.9, random() < 0.5 ? 0.9 : 0.1] });
      }
    });
    tents.castShadow = tents.receiveShadow = true;
    tents.name = 'tailgates';
    tents.computeBoundingSphere();
    this.things.add(tents);
    const cloth = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
    paintByInstance(cloth); peopleFinish(cloth); walkCycle(cloth); gestureArms(cloth);
    shapes.forEach((shape, look) => {
      const mine = guests.filter((g) => g.look === look);
      if (!mine.length) { shape.dispose(); return; }
      shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 2), 2));
      shape.setAttribute('gesture', new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap((g) => g.arms)), 2));
      const people = new THREE.InstancedMesh(shape, cloth, mine.length);
      mine.forEach((g, i) => { people.setMatrixAt(i, g.at); people.setColorAt(i, c.set(g.shirt)); });
      people.castShadow = true;
      people.computeBoundingSphere();
      this.things.add(people);
    });
    this.fly(poles);
    this.onTailgates?.(spots);
  }

  /** Flags on poles, waving. */
  private fly(poles: readonly Pole[]): void {
    if (!poles.length) return;
    const flags = new THREE.InstancedMesh(flagShape(), flagPaint(), poles.length), sticks = new THREE.InstancedMesh(painted(new THREE.CylinderGeometry(0.035, 0.05, 1, 6).translate(0, 0.5, 0), '#e9e4d8'), new THREE.MeshLambertMaterial({ vertexColors: true }), poles.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    poles.forEach((p, i) => {
      sticks.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.identity(), new THREE.Vector3(1, p.high, 1)));
      flags.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y + p.high - 1.15, p.z), q.setFromAxisAngle(up, p.turn), new THREE.Vector3(1, 1, 1)));
      flags.setColorAt(i, c.set([CRIMSON[0], GRAY[1], CRIMSON[2], CREAM][i % 4]));
    });
    flags.computeBoundingSphere(); sticks.computeBoundingSphere();
    this.things.add(flags, sticks);
  }
}

/** Marks which corners take their instance's colour. */
function takes(shape: THREE.BufferGeometry, paint: boolean): THREE.BufferGeometry {
  return shape.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(paint ? 1 : 0), 1));
}

/** Someone in the stands, seen from afar: a shirt, legs, and a head in a cap of the same colour. */
function fanShape(): THREE.BufferGeometry {
  const legs = new THREE.BoxGeometry(0.36, 0.5, 0.26).translate(0, 0.25, 0), body = new THREE.CylinderGeometry(0.17, 0.25, 0.62, 5, 1, true).translate(0, 0.8, 0), head = new THREE.CylinderGeometry(0.13, 0.11, 0.2, 6, 1, true).translate(0, 1.2, 0), cap = new THREE.ConeGeometry(0.155, 0.13, 6).translate(0, 1.36, 0);
  return merged([takes(painted(legs, '#3b4658'), false), takes(painted(body, '#ffffff'), true), takes(painted(head, '#c98f6b'), false), takes(painted(cap, '#e8e8e8'), true)]);
}

/** They jiggle about, and every so often the wave comes round. */
function fanPaint(): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintByInstance(material);
  patchShader(material, 'cheering', (shader) => {
    shader.uniforms.uTime = DETAIL_TIME;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cheer;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float wave = pow(max(0.0, cos(cheer.x - uTime * 0.75)), 40.0);
transformed.y += position.y * wave * 0.4 + wave * 0.35 + 0.05 * abs(sin(uTime * (3.0 + 2.0 * cheer.y) + cheer.y * 40.0));`);
  });
  return material;
}

function painter(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  paintByInstance(material);
  return material;
}

/** A pop-up canopy with a table of food and a cool box under it. */
function tentShape(): THREE.BufferGeometry {
  const half = CANOPY / 2, parts: THREE.BufferGeometry[] = [];
  const roof = new THREE.ConeGeometry(half * Math.SQRT2 * 1.04, 0.75, 4, 1, true).rotateY(Math.PI / 4).translate(0, CANOPY_HIGH + 0.52, 0);
  const skirt = new THREE.CylinderGeometry(half * Math.SQRT2 * 1.04, half * Math.SQRT2 * 1.04, 0.3, 4, 1, true).rotateY(Math.PI / 4).translate(0, CANOPY_HIGH, 0);
  parts.push(takes(painted(roof, '#ffffff'), true), takes(painted(skirt, '#e8e8e8'), true));
  const plain = (shape: THREE.BufferGeometry, colour: string) => parts.push(takes(painted(shape, colour), false));
  for (const x of [-1, 1]) for (const z of [-1, 1]) plain(new THREE.BoxGeometry(0.06, CANOPY_HIGH, 0.06).translate(x * (half - 0.05), CANOPY_HIGH / 2, z * (half - 0.05)), '#d8d5cc');
  plain(new THREE.BoxGeometry(1.7, 0.06, 0.7).translate(0, 0.78, 0.6), '#f6ecd8');
  for (const x of [-0.75, 0.75]) plain(new THREE.BoxGeometry(0.06, 0.75, 0.6).translate(x, 0.38, 0.6), '#8a6a4a');
  // A bowl of something red, a pie, and a stack of buns.
  plain(new THREE.CylinderGeometry(0.17, 0.11, 0.13, 8).translate(-0.55, 0.88, 0.6), '#c8412f');
  plain(new THREE.CylinderGeometry(0.18, 0.15, 0.08, 9).translate(0, 0.85, 0.65), '#d99a4b');
  plain(new THREE.BoxGeometry(0.34, 0.18, 0.26).translate(0.52, 0.9, 0.58), '#e0b577');
  plain(new THREE.BoxGeometry(0.6, 0.36, 0.38).translate(0.75, 0.18, -0.85), '#a6192e');
  plain(new THREE.BoxGeometry(0.62, 0.08, 0.4).translate(0.75, 0.4, -0.85), '#f6ecd8');
  return merged(parts);
}

/** A flag 1.7 metres long, flying from its pole along +x. */
function flagShape(): THREE.BufferGeometry { return new THREE.PlaneGeometry(1.7, 1.05, 8, 1).translate(0.87, 0.5, 0); }

function flagPaint(): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  patchShader(material, 'flying', (shader) => {
    shader.uniforms.uTime = DETAIL_TIME;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float loose = position.x / 1.7;
transformed.z += loose * 0.24 * sin(position.x * 4.2 - uTime * 6.0 + instanceMatrix[3].x);
transformed.y -= loose * loose * 0.16;`);
  });
  return material;
}
