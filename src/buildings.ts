import * as THREE from 'three';
import type { MapBuilding, MapPlace, MapRoad } from './data';
import type { ChimneyTop } from './chimneySmoke';
import { buildHouse, type HouseMesh, type HouseSite, distanceToRing, EAVES_OVERHANG, SIDING_COLOURS, FASCIA, frontDoor, type FrontDoor, inStorybookStreets, linear, planRoof, pointInRing, streetFinder, type RoofPlan } from './houseKit';
import { buildParts } from './measuredParts';
import { buildOutbuilding, inStorageYard, outbuildingKind } from './outbuildingKit';
import { blockLights, blockStyle, buildBlock } from './shopKit';
import { shortStreetName } from './streetNames';
import { surveyedFront, surveyedRoof } from './buildingSurvey';
import { houseSurvey } from './houseSurvey';
import type { Driveway } from './driveways';
import { buildSurveyedHouse, surveyedEaves } from './surveyedHouse';
import { landmarkBuildings } from './landmarks';
import { lengthen, letGo, LongList } from './longList';
import { BUILDING_COLOURS, ROOF_COLOURS, buildingFamily } from './palette';
import { hashString } from './random';
import type { Railing } from './railings';
import type { Terrain } from './terrain';
import type { HouseTrim } from './houseTrim';
import { paintedFinish } from './storybook';

export interface BuildingLayer {
  mesh: THREE.Mesh;
  /** For each triangle, which building (index into map.buildings) it belongs to. */
  triangleOwner: Uint32Array;
  /** For each building, its first triangle and how many it has. */
  ranges: { start: number; count: number }[];
  /** Whether any building is painted with tiles of the shared sheet (the storybook houses), so the sheet must be loaded. */
  usesSheet: boolean;
  /** The front door of each one-storey storybook house, with its floor's height, for its front step and walk (see frontWalks.ts). */
  frontDoors: HouseDoor[];
  /** The top of each house's chimney, for its smoke (see chimneySmoke.ts). */
  chimneys: ChimneyTop[];
  /** Where the houses' and blocks' woodwork goes, for those near the camera (see houseTrim.ts). */
  trims: HouseTrim[];
  /** The apartment buildings' railings (see railings.ts). */
  railings: Railing[];
}

/** A house's front door (see `frontDoor`) and the height of its sill. */
export interface HouseDoor extends FrontDoor {
  floor: number;
  /** See `HouseMesh.wallTop`. */
  wallTop?: (x: number, z: number) => number | null;
}

const UP = new THREE.Vector3(0, 1, 0);

export function buildingMaterial(): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  return material;
}

/**
 * Extrudes every building footprint into a simple block sitting on the hills.
 * Small houses get pitched (gable) roofs, and the houses in the storybook
 * neighbourhoods are built as storybook houses (see houseKit.ts). All buildings
 * share one mesh; once the landmarks are in, it's drawn a block at a time (see buildingBlocks.ts).
 * `share` is which of them to build, where helpers do some each (see `joinShares`).
 */
export function buildBuildings(buildings: MapBuilding[], terrain: Terrain, roads: readonly MapRoad[] = [], places: readonly MapPlace[] = [], driveways: readonly Driveway[] = [], share = { from: 0, to: buildings.length }): BuildingLayer {
  const pins = placesInside(buildings, places);
  const shops = new Set(pins.keys());
  const addressStreet = addressFinder(roads);
  const positions = new LongList(Float32Array);
  const colours = new LongList(Float32Array);
  const windowless = new LongList(Float32Array);
  const painted = new LongList(Float32Array);
  const paintedUv = new LongList(Float32Array);
  const garages = driveways.filter((way) => way.garageWall).map(({ x0, z0, width }) => ({ x: x0, z: z0, width: width ?? 0 }));
  const nearestStreet = streetFinder(roads.filter((r) => r.k === 'minor' || r.k === 'major').map((r) => r.p));
  const owners = new LongList(Uint32Array);
  let usesSheet = false;
  const frontDoors: HouseDoor[] = [];
  const chimneys: ChimneyTop[] = [];
  const trims: HouseTrim[] = [];
  const railings: Railing[] = [];
  const ranges: BuildingLayer['ranges'] = [];
  const wall = new THREE.Color(), wallDark = new THREE.Color(), roof = new THREE.Color();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), normal = new THREE.Vector3();

  const landmarks = new Set(landmarkBuildings(buildings));
  const complexes = complexBuildings(buildings, shops, landmarks);
  let owner = 0;
  const addTriangle = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, colourP: THREE.Color, colourQ: THREE.Color, colourR: THREE.Color, facing: THREE.Vector3) => {
    e1.subVectors(q, p);
    e2.subVectors(r, p);
    normal.crossVectors(e1, e2);
    const flip = normal.dot(facing) < 0;
    const verts = flip ? [p, r, q] : [p, q, r];
    const cols = flip ? [colourP, colourR, colourQ] : [colourP, colourQ, colourR];
    for (let i = 0; i < 3; i++) {
      positions.add(verts[i].x); positions.add(verts[i].y); positions.add(verts[i].z);
      colours.add(cols[i].r); colours.add(cols[i].g); colours.add(cols[i].b);
      windowless.add(0);
      painted.add(0);
      paintedUv.add(0); paintedUv.add(0);
    }
    owners.add(owner);
  };

  /** Adds a building built by one of the kits (painted with the shared sheet, with its own windows). */
  const addPainted = (built: HouseMesh) => {
    const startTriangle = owners.length;
    positions.addAll(built.positions);
    colours.addAll(built.colours);
    painted.addAll(built.painted);
    paintedUv.addAll(built.paintedUv);
    usesSheet ||= built.painted.some((mark) => mark > 0);
    for (let i = 0; i < built.painted.length; i++) windowless.add(1);
    for (let i = 0; i < built.painted.length; i += 3) owners.add(owner);
    ranges.push({ start: startTriangle, count: owners.length - startTriangle });
  };

  buildings.slice(share.from, share.to).forEach((building, i) => {
    const index = owner = share.from + i;
    const startTriangle = owners.length;
    const ring = footprint(building.p);
    // Landmarks get their hand-made model later (see landmarkModels.ts) instead of a block.
    if (ring.length < 3 || landmarks.has(index)) {
      ranges.push({ start: startTriangle, count: 0 });
      return;
    }
    const family = familyOf(building, ring);
    const seed = hashString(building.p.slice(0, 4).join(','));
    const wallChoices = BUILDING_COLOURS[family];
    const roofChoices = ROOF_COLOURS[family];
    wall.setStyle(validColour(building.c) ?? wallChoices[seed % wallChoices.length]);
    wallDark.copy(wall).multiplyScalar(0.72);
    roof.setStyle(roofChoices[(seed >>> 8) % roofChoices.length]);

    const inComplex = complexes.has(index);
    const { minGround, maxGround, gable, eaves, plan, storeys } = wallTop(building, ring, family, terrain, shops.has(index), inComplex);
    const base = minGround - 0.6;

    // A measured building is built to its real shape, all of it or the parts beside its main block (decision 0260).
    const { look } = building, floor = ring.reduce((sum, [x, z]) => sum + terrain.heightAt(x, z), 0) / ring.length;
    const addParts = (built: HouseMesh): HouseMesh => {
      if (look?.parts) buildParts(built, look.parts, { floor, seed, wall: look.wall, groundAt: (x, z) => terrain.heightAt(x, z) });
      return built;
    };
    if (look?.parts && look.roofAt === undefined) {
      addPainted(addParts({ positions: [], colours: [], painted: [], paintedUv: [] }));
      return;
    }

    // Carports, canopies, storage units, barns, sheds and greenhouses are built by the outbuilding kit (decisions 0017 and 0018).
    const outbuilding = outbuildingKind(building.k, ring, shops.has(index), building.n);
    if (outbuilding) {
      const shed = buildOutbuilding(outbuilding, { ring, base, ground: maxGround, seed, height: building.h, tag: building.k });
      addPainted(shed);
      return;
    }

    // Shops, offices, schools, the hospital and the dormitories are built by the shop kit (decision 0019).
    const style = blockStyle(building.k, family === 'commercial', shops.has(index));
    if (style) {
      const centre = ring.reduce<[number, number]>((sum, [x, z]) => [sum[0] + x / ring.length, sum[1] + z / ring.length], [0, 0]);
      const inside = pins.get(index) ?? [];
      // A shop faces the way it was checked by eye to face, or the street of its address where its
      // pins have one, or else the nearest street (decision 0024).
      const street = (style === 'shop' ? surveyedFront(ring) ?? firstOf(inside, (place) => addressStreet(place.a, centre)) : null) ?? nearestStreet(centre);
      // Its name board: the names of the shops in it, or its own name.
      const names = style !== 'shop' ? [] : inside.length > 0 ? inside.map((place) => ({ text: place.n, at: [place.x, place.z] as [number, number] }))
        : building.n ? [{ text: building.n, at: null }] : [];
      const skirt = look?.skirt && { ...look.skirt, foot: floor + look.skirt.foot, top: floor + look.skirt.top };
      const core = look?.core ? footprint(look.core) : ring, roofY = look?.roofAt === undefined ? undefined : floor + look.roofAt;
      // Where a measured building backs into a bank, its floor is a storey below its roof, not up on the bank.
      const ground = roofY === undefined ? maxGround : Math.max(minGround, Math.min(maxGround, roofY - LOW_STOREY));
      const block = addParts(buildBlock({ ring: core, base, ground, height: building.h, seed, street, style, names, wall: look?.wall, roof: look?.roof ?? surveyedRoof(ring) ?? undefined, groundAt: (x, z) => terrain.heightAt(x, z), skirt, roofY }));
      if (block.trims) trims.push(...block.trims);
      addPainted(block);
      return;
    }

    if (plan) {
      const roofColour = look?.roof;
      if (!validColour(building.c)) wall.setStyle(SIDING_COLOURS[(seed >>> 4) % SIDING_COLOURS.length]);
      // Storybook apartment buildings take the houses' bolder roofs, not the plain map's greys.
      if (inComplex || isStorybookApartments(building, shops.has(index))) roof.setStyle(ROOF_COLOURS.house[(seed >>> 8) % ROOF_COLOURS.house.length]);
      const centre = ring.reduce<[number, number]>((sum, [x, z]) => [sum[0] + x / ring.length, sum[1] + z / ring.length], [0, 0]);
      const street = nearestStreet(centre);
      const site: HouseSite = {
        ring, plan, base, floor: maxGround + HOUSE_FLOOR, eaves, seed,
        wall: [wall.r, wall.g, wall.b], roof: [roof.r, roof.g, roof.b],
        street, storeys, groundAt: (x, z) => terrain.heightAt(x, z),
        garages: garages.filter((g) => Math.hypot(g.x - centre[0], g.z - centre[1]) < 40),
      };
      const isHouse = storeys === 1 && isStorybookHouse(building, ring);
      // A house whose real shape is known is built to it (decision 0248).
      const survey = isHouse ? houseSurvey(ring) : null;
      const house = survey?.roofs.length ? buildSurveyedHouse(site, survey, maxGround) : buildHouse(survey?.roof ? { ...site, roof: linear(survey.roof) } : roofColour ? { ...site, roof: linear(roofColour) } : site);
      const door = isHouse ? frontDoor(ring, street) : null;
      if (door) frontDoors.push({ ...door, floor: maxGround + HOUSE_FLOOR, ...(house.wallTop && { wallTop: house.wallTop }) });
      if (house.chimney) chimneys.push({ x: house.chimney[0], y: house.chimney[1], z: house.chimney[2] });
      if (house.trim) trims.push(house.trim);
      if (house.railings) railings.push(...house.railings);
      addPainted(house);
      return;
    }

    // Walls, wound so they face outward.
    const outward = new THREE.Vector3();
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i];
      const [x1, z1] = ring[(i + 1) % ring.length];
      outward.set(-(z1 - z0), 0, x1 - x0); // the ring runs anticlockwise seen from above, so this points out
      a.set(x0, base, z0); b.set(x1, base, z1); c.set(x1, eaves, z1);
      addTriangle(a, b, c, wallDark, wallDark, wall, outward);
      b.set(x0, eaves, z0);
      addTriangle(a, c, b, wallDark, wall, wall, outward);
    }

    if (gable) {
      const ridge = eaves + gable.rise;
      const [p0, p1, p2, p3] = gable.corners;
      const ra = new THREE.Vector3(gable.ridgeA[0], ridge, gable.ridgeA[1]);
      const rb = new THREE.Vector3(gable.ridgeB[0], ridge, gable.ridgeB[1]);
      const v = (p: [number, number]) => new THREE.Vector3(p[0], eaves, p[1]);
      const [v0, v1, v2, v3] = [v(p0), v(p1), v(p2), v(p3)];
      // Two roof slopes…
      addTriangle(v0, v1, ra, roof, roof, roof, UP);
      addTriangle(v0, ra, rb, roof, roof, roof, UP);
      addTriangle(v2, v3, rb, roof, roof, roof, UP);
      addTriangle(v2, rb, ra, roof, roof, roof, UP);
      // …and the triangular wall ends.
      const centre = new THREE.Vector3((p0[0] + p2[0]) / 2, eaves, (p0[1] + p2[1]) / 2);
      addTriangle(v1, v2, ra, wall, wall, wall, ra.clone().sub(centre).setY(0));
      addTriangle(v3, v0, rb, wall, wall, wall, rb.clone().sub(centre).setY(0));
    } else {
      const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
      const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const [i, j, k] of triangles) {
        a.set(contour[i].x, eaves, contour[i].y);
        b.set(contour[j].x, eaves, contour[j].y);
        c.set(contour[k].x, eaves, contour[k].y);
        addTriangle(a, b, c, roof, roof, roof, UP);
      }
    }
    ranges.push({ start: startTriangle, count: owners.length - startTriangle });
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions.take(), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours.take(), 3));
  // Storybook houses have their own painted windows, so no made-up lit windows (dayNight.ts) on them.
  geometry.setAttribute('windowless', new THREE.BufferAttribute(windowless.take(), 1));
  geometry.setAttribute('painted', new THREE.BufferAttribute(painted.take(), 1));
  geometry.setAttribute('paintedUv', new THREE.BufferAttribute(paintedUv.take(), 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, buildingMaterial());
  mesh.name = 'buildings';
  return { mesh, triangleOwner: owners.take(), ranges, usesSheet, frontDoors, chimneys, trims, railings };
}

/** Puts one share of the buildings after another: the same as building them all at once. */
export function joinShares(first: BuildingLayer, next: Omit<BuildingLayer, 'mesh'> & { geometry: THREE.BufferGeometry }): BuildingLayer {
  const one = first.mesh.geometry, both = new THREE.BufferGeometry(), before = first.triangleOwner.length;
  for (const [name, { array, itemSize }] of Object.entries(one.attributes)) {
    const more = next.geometry.getAttribute(name).array as Float32Array<ArrayBuffer>, { length } = array;
    const all = lengthen(array as Float32Array<ArrayBuffer>, length + more.length);
    all.set(more, length);
    both.setAttribute(name, new THREE.BufferAttribute(all, itemSize));
    // (One at a time, giving back room as it goes: they're too big to have all of them twice.)
    letGo(more);
  }
  first.mesh.geometry = both;
  const triangleOwner = new Uint32Array(before + next.triangleOwner.length);
  triangleOwner.set(first.triangleOwner);
  triangleOwner.set(next.triangleOwner, before);
  return {
    mesh: first.mesh, triangleOwner,
    ranges: [...first.ranges, ...next.ranges.map(({ start, count }) => ({ start: start + before, count }))],
    usesSheet: first.usesSheet || next.usesSheet,
    frontDoors: [...first.frontDoors, ...next.frontDoors], chimneys: [...first.chimneys, ...next.chimneys],
    trims: [...first.trims, ...next.trims], railings: [...first.railings, ...next.railings],
  };
}

/**
 * Buildings the map data tags as houses are storybook houses wherever they stand, out in the
 * country too (decision 0018). Unlabelled ones only in the storybook neighbourhoods, where they are
 * nearly all houses; elsewhere they might be shops.
 */
const TAGGED_HOUSES = new Set(['house', 'detached', 'semidetached_house']);

/** How high a storybook house's ground floor stands above the highest ground under it (metres). */
const HOUSE_FLOOR = 0.25;
/** A storybook house's walls are at least this tall above the highest ground under it (metres). */
const HOUSE_MIN_EAVES = 2.8;
/** The least a measured building's floor is below its flat roof (metres). */
const LOW_STOREY = 3.2;
/** One floor of a storybook apartment building (metres). */
const STOREY = 2.9;
/** Below this footprint (square metres), a building tagged as apartments is an outbuilding of one floor. */
const SMALL_OUTBUILDING = 60;

/**
 * How many floors a storybook apartment building has, from its height in the map data (which
 * gives most of them 11 m: three floors under a pitched roof).
 */
export function apartmentStoreys(height: number): number {
  return Math.min(6, Math.max(2, Math.round((height - 2) / STOREY)));
}

/** Footprint corners without the repeated closing point, anticlockwise seen from above (north up). */
/** A building's outline as corners, anticlockwise from above, without a repeated closing corner. */
export function footprint(p: number[]): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i < p.length; i += 2) ring.push([p[i], p[i + 1]]);
  const [fx, fz] = ring[0], [lx, lz] = ring[ring.length - 1];
  if (ring.length > 1 && fx === lx && fz === lz) ring.pop();
  // Shoelace sum in x/z: positive means clockwise seen from above (x east, z south, so north is up).
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    sum += x0 * z1 - x1 * z0;
  }
  if (sum > 0) ring.reverse();
  return ring;
}

/**
 * Whether a building is built as a storybook house (one that isn't a shop): a house under 12 m
 * in a storybook neighbourhood, or tagged as a house anywhere.
 */
export function isStorybookHouse(building: MapBuilding, ring: [number, number][] = footprint(building.p)): boolean {
  return ring.length >= 3 && familyOf(building, ring) === 'house' && building.h < 12 && (inStorybookStreets(ring) || TAGGED_HOUSES.has(building.k));
}

/** What kind of building it is, for its colours and roof (big unlabelled buildings count as shops and offices). */
function familyOf(building: MapBuilding, ring: [number, number][]): ReturnType<typeof buildingFamily> {
  return building.k === 'yes' && footprintArea(ring) > 600 ? 'commercial' : buildingFamily(building.k);
}

/**
 * Where a building's walls stop: the ground under it, its gable roof (small houses), and the
 * height of its eaves. A house in a storybook neighbourhood gets its storybook roofs (`plan`) instead.
 */
function wallTop(building: MapBuilding, ring: [number, number][], family: ReturnType<typeof buildingFamily>, terrain: Terrain, shop = false, inComplex = false): {
  minGround: number; maxGround: number; gable: ReturnType<typeof gableShape>; eaves: number; plan: RoofPlan | null; storeys: number;
} {
  let minGround = Infinity, maxGround = -Infinity;
  for (const [x, z] of ring) {
    const g = terrain.heightAt(x, z);
    minGround = Math.min(minGround, g);
    maxGround = Math.max(maxGround, g);
  }
  if (!shop && isStorybookHouse(building, ring)) {
    // About one in five has a hipped roof all round.
    const plan = planRoof(ring, hashString(`hip:${building.p.slice(0, 4).join(',')}`) % 5 === 0);
    const eaves = Math.max(minGround + building.h - plan.rise, maxGround + HOUSE_MIN_EAVES);
    return { minGround, maxGround, gable: null, eaves, plan, storeys: 1 };
  }
  if (inComplex || isStorybookApartments(building, shop)) {
    // About one in three has a hipped roof all round. Its floors stand on the highest ground under it.
    const plan = planRoof(ring, hashString(`hip:${building.p.slice(0, 4).join(',')}`) % 3 === 0);
    const measured = building.look?.eaves;
    if (measured !== undefined) {
      const floor = ring.reduce((sum, [x, z]) => sum + terrain.heightAt(x, z), 0) / ring.length;
      const eaves = Math.max(floor + measured, maxGround + HOUSE_MIN_EAVES);
      return { minGround, maxGround, gable: null, eaves, plan: withRise(plan, Math.max(floor + building.h - eaves, 0.6)), storeys: Math.max(1, Math.round((eaves - maxGround - HOUSE_FLOOR) / STOREY)) };
    }
    // Small outbuildings tagged as apartments (mailbox shelters, sheds) get one floor, and so do
    // the low unlabelled buildings of a complex (its office or laundry).
    const storeys = footprintArea(ring) < SMALL_OUTBUILDING || (inComplex && complexOutbuilding(building, ring)) ? 1 : apartmentStoreys(building.h);
    const floors = storeys === 1 ? HOUSE_MIN_EAVES - HOUSE_FLOOR : storeys * STOREY;
    return { minGround, maxGround, gable: null, eaves: maxGround + HOUSE_FLOOR + floors, plan, storeys };
  }
  const gable = family === 'house' && ring.length === 4 && building.h < 12 ? gableShape(ring) : null;
  const eaves = Math.max(minGround + building.h - (gable ? gable.rise : 0), maxGround + 2.4);
  return { minGround, maxGround, gable, eaves, plan: null, storeys: 1 };
}

/** The same roofs, made steeper or flatter so the highest rises `rise` over the eaves. */
function withRise(plan: RoofPlan, rise: number): RoofPlan {
  const by = plan.rise > 0 ? rise / plan.rise : 1;
  return { ...plan, rise: plan.rise * by, blocks: plan.blocks.map((b) => ({ ...b, rise: b.rise * by })) };
}

/**
 * Whether a building is drawn as a storybook apartment building: everything tagged as apartments
 * in the map data, all over town (not the dormitories or hotels, which share their plain colours),
 * unless it has a shop pin or a hand-made model. Tall towers stay plain blocks.
 */
export function isStorybookApartments(building: MapBuilding, shop = false): boolean {
  return building.k === 'apartments' && building.h < 22 && !shop;
}

/** How close (metres) an unlabelled building must stand to a storybook apartment building to count as part of its complex. */
const COMPLEX_REACH = 25;

/**
 * The unlabelled buildings of the apartment complexes: buildings the map data only calls
 * "building" (no shop pin, not a landmark, not a storage unit) that stand within 25 m of a
 * storybook apartment building, or whose name says they are apartments. They are built as
 * storybook apartment buildings too (decision 0017).
 */
export function complexBuildings(buildings: readonly MapBuilding[], shops: ReadonlySet<number>, landmarks: ReadonlySet<number> = new Set()): Set<number> {
  type Seed = { ring: [number, number][]; box: [number, number, number, number] };
  const seedOf = (ring: [number, number][]): Seed => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    return { ring, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  };
  const seeds: Seed[] = [];
  const candidates = new Map<number, [number, number][]>();
  buildings.forEach((building, index) => {
    if (landmarks.has(index) || shops.has(index)) return;
    const ring = footprint(building.p);
    if (ring.length < 3) return;
    if (isStorybookApartments(building)) seeds.push(seedOf(ring));
    else if (building.k === 'yes' && building.h < 22 && !inStorageYard(ring) && !inStorybookStreets(ring)) candidates.set(index, ring);
  });
  const near = (ring: [number, number][], others: readonly Seed[]) => ring.some(([x, z]) => others.some(({ ring: other, box: [w, n, e, s] }) =>
    x > w - COMPLEX_REACH && x < e + COMPLEX_REACH && z > n - COMPLEX_REACH && z < s + COMPLEX_REACH
    && (pointInRing([x, z], other) || distanceToRing([x, z], other) < COMPLEX_REACH)));
  const members = new Set<number>();
  // A complex's buildings stand near each other: a building near one already counted counts too
  // (a few rounds, so the whole complex is found but it can't spread across town).
  let found = seeds;
  for (let round = 0; round < 3 && found.length > 0; round++) {
    const next: Seed[] = [];
    for (const [index, ring] of candidates) {
      if (members.has(index)) continue;
      if ((round === 0 && /apartment/i.test(buildings[index].n ?? '')) || near(ring, found)) {
        members.add(index);
        // Only apartment-sized buildings lead on to their neighbours, not garages and sheds.
        if (footprintArea(ring) >= COMPLEX_SEED_AREA) next.push(seedOf(ring));
      }
    }
    found = next;
  }
  return members;
}

/** An unlabelled complex building smaller than this (square metres) can't lead on to its neighbours. */
const COMPLEX_SEED_AREA = 120;

/**
 * Whether a complex's unlabelled building is a one-floor outbuilding (its office, laundry or
 * maintenance shop, or anything under 120 m²) rather than a building of flats.
 */
function complexOutbuilding(building: MapBuilding, ring: [number, number][]): boolean {
  return footprintArea(ring) < 120 || /office|maintenance|laundry|club|garage/i.test(building.n ?? '');
}

/**
 * The buildings with a shop or restaurant pin inside them (`MapPlace`): small unlabelled shops
 * look like houses in the map data, so these stay plain blocks instead of storybook houses.
 */
export function pinnedBuildings(buildings: readonly MapBuilding[], places: readonly MapPlace[]): Set<number> {
  return new Set(placesInside(buildings, places).keys());
}

/** The pins inside each building that has any, by the building's index in `buildings`. */
export function placesInside(buildings: readonly MapBuilding[], places: readonly MapPlace[]): Map<number, MapPlace[]> {
  const inside = new Map<number, MapPlace[]>();
  if (places.length === 0) return inside;
  buildings.forEach((building, index) => {
    const p = building.p;
    let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      west = Math.min(west, p[i]); east = Math.max(east, p[i]);
      north = Math.min(north, p[i + 1]); south = Math.max(south, p[i + 1]);
    }
    let ring: [number, number][] | null = null;
    for (const place of places) {
      if (place.x < west || place.x > east || place.z < north || place.z > south) continue;
      ring ??= footprint(p);
      if (!pointInRing([place.x, place.z], ring)) continue;
      const list = inside.get(index);
      if (list) list.push(place);
      else inside.set(index, [place]);
    }
  });
  return inside;
}

/** How far (metres) from a shop the street of its address may be. */
const ADDRESS_REACH = 120;

/**
 * Finds the street a place's address is on ("225 North Grand Avenue", "520 S Grand Ave"): the
 * nearest point of a street of that name to `spot`, or null if there's none within 120 m or the
 * address names no street the map has.
 */
export function addressFinder(roads: readonly MapRoad[]): (address: string | undefined, spot: [number, number]) => [number, number] | null {
  const lines = new Map<string, number[][]>();
  for (const road of roads) {
    if (!road.n || road.k === 'path') continue;
    const name = streetKey(road.n);
    const list = lines.get(name);
    if (list) list.push(road.p);
    else lines.set(name, [road.p]);
  }
  const finders = new Map<string, ReturnType<typeof streetFinder>>();
  return (address, spot) => {
    if (!address) return null;
    const name = streetKey(addressStreet(address));
    const found = lines.get(name);
    if (!found) return null;
    let finder = finders.get(name);
    if (!finder) finders.set(name, (finder = streetFinder(found, ADDRESS_REACH)));
    return finder(spot);
  };
}

/**
 * The street of an address, without its number: "100 A East Main Street" → "East Main Street"
 * (a lone N, S, E or W after the number is the street's direction, as in "520 S Grand Ave").
 */
export function addressStreet(address: string): string {
  return address.trim().replace(/^\d+[A-Za-z]?(\s+[A-DF-MO-RT-VX-Z](?=\s))?\s+/i, '');
}

/** A street's name as street signs shorten it, so "S Grand Ave", "Grand Avenue South" and "South Grand Avenue" match. */
function streetKey(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  // "Grand Avenue South": the direction goes first.
  if (words.length > 2 && /^(north|south|east|west|northeast|northwest|southeast|southwest)$/i.test(words[words.length - 1])) words.unshift(words.pop()!);
  const short = shortStreetName(words.map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join(' '));
  return short.toLowerCase().replace(/\./g, '');
}

/** The first answer `find` gives that isn't null. */
function firstOf<T, R>(list: readonly T[], find: (item: T) => R | null): R | null {
  for (const item of list) {
    const found = find(item);
    if (found !== null) return found;
  }
  return null;
}

/**
 * A building's outline (anticlockwise from above), what kind it is, and how
 * high its eaves are: where holiday lights hang (see `holidays.ts`). Null for
 * one too small to draw. `along` gives them wall by wall, where a house has roofs of different heights.
 * (It takes every house as unpinned; the holiday lights
 * go only on buildings tagged as houses, which almost never have a shop pin.)
 */
export function eavesOf(building: MapBuilding, terrain: Terrain): { ring: [number, number][]; family: ReturnType<typeof buildingFamily>; eaves: number; along?: number[] } | null {
  const ring = footprint(building.p);
  if (ring.length < 3) return null;
  const family = familyOf(building, ring);
  const { eaves, plan, maxGround } = wallTop(building, ring, family, terrain);
  // A block built by the shop kit hangs its lights under its cornice.
  const style = plan || outbuildingKind(building.k, ring, false, building.n) ? null : blockStyle(building.k, family === 'commercial');
  if (style) return { ring, family, eaves: maxGround + blockLights(style, building.h) };
  // A storybook house's lights hang under its deep eaves, below the board along the roof's edge.
  const survey = plan && isStorybookHouse(building, ring) ? houseSurvey(ring) : null;
  if (survey?.roofs.length) {
    const along = surveyedEaves(ring, survey, maxGround);
    return { ring, family, eaves: Math.max(...along), along };
  }
  const block = plan?.blocks[0];
  return { ring, family, eaves: block ? eaves - (block.rise * EAVES_OVERHANG) / block.halfWidth - FASCIA : eaves };
}

/** For a four-cornered house: where the roof ridge goes and how high it rises. */
function gableShape(ring: [number, number][]) {
  const len = (p: [number, number], q: [number, number]) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  // Rotate the corners so the long walls are corners 0→1 and 2→3.
  const corners = len(ring[0], ring[1]) >= len(ring[1], ring[2]) ? ring : [ring[1], ring[2], ring[3], ring[0]];
  const shortSide = Math.min(len(corners[1], corners[2]), len(corners[3], corners[0]));
  if (shortSide < 3) return null;
  return {
    corners: corners as [[number, number], [number, number], [number, number], [number, number]],
    ridgeA: mid(corners[1], corners[2]),
    ridgeB: mid(corners[3], corners[0]),
    rise: Math.min(shortSide * 0.38, 3.2),
  };
}

function footprintArea(ring: [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    sum += x0 * z1 - x1 * z0;
  }
  return Math.abs(sum) / 2;
}

function validColour(colour?: string): string | undefined {
  return colour && CSS.supports('color', colour) ? colour : undefined;
}
