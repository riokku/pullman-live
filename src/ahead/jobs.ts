import * as THREE from 'three';
import { computeBoundsTree, MeshBVH, type SerializedBVH } from 'three-mesh-bvh';
import { type BuildingBlock, sortIntoBlocks } from '../buildingBlocks';
import { buildBuildings, type BuildingLayer, type HouseDoor, joinShares } from '../buildings';
import type { BulbOut } from '../bulbOuts';
import { bridgeSpans, withRoadBridges } from '../bridges';
import { campusWalks } from '../campusGrounds';
import { onCampusPaving, pathsOffPaving } from '../campusPaving';
import { inPavedGap } from '../crossingIslands';
import { curbGeometry, type StreetSides } from '../curbs';
import type { MapData, MapRoad, TransitData } from '../data';
import { roadTopsOf } from '../drive/roadTops';
import { type Driveway, drivewayGeometry, drivewayPlaces, fromSurvey } from '../driveways';
import { type FrontWalk, frontWalkPlaces, frontWalkShapes, type FrontWalkShapes } from '../frontWalks';
import { type GarageDoor, garageCovers, garageDoorPlaces } from '../garageDoors';
import { type MeasuredRoofs, useMeasuredRoofs } from '../houseSurvey';
import { joinLandmarks, type LandmarkFiles, type LandmarkFinish, placeLandmarks, type PlacedLandmarks } from '../landmarkModels';
import { lanesOnLots, walkOffLanes } from '../lanesOnLots';
import { lotCurbShapes } from '../lotCurbs';
import { lanePaving, lotLanes, lotMouths } from '../lotLanes';
import { sidewalkGeometry, sidewalkLines } from '../neighbourhoodSidewalks';
import { lotGeometry, type SpaceLine, spaceLineGeometry, spaceLines } from '../parkingLots';
import { SLANTED_ROWS } from '../parkingSlants';
import { doorTraced, joinRealWalks, REAL_YARDS, yardGroundGeometry, yardPlantShapes, yardTraced } from '../realYards';
import { forgetStreetStrips } from '../ribbons';
import { roadShapes } from '../roads';
import { campusPlaces, SITE_FIXES, siteAisles, siteCurbLines, siteIslands } from '../siteFixes';
import { joinStreets } from '../streetJoins';
import { Terrain, type TerrainNumbers } from '../terrain';
import { townCorners } from '../townCorners';
import { trailGeometry, trailsOf } from '../trails';
import { routeLines } from '../transit/buses';
import type { Bulb } from '../turningCircles';
import { wheatFieldGeometry } from '../wheatFields';
import { pack, type PackedShape, unpack } from './packing';

/**
 * The longest jobs in building the town, which helpers do beside the page (decision 0271).
 * They only work shapes out: nothing here may touch the page or paint a picture.
 */

type Spot = { x: number; z: number };

/** What the jobs start from: the map, once everything has been put right on it. */
export interface Facts {
  terrain: TerrainNumbers;
  map: MapData;
  sides: (StreetSides | null)[];
  bulbs: Bulb[];
  tracedDriveways: Driveway[];
  streetTrees: Spot[];
  houseRoofs: MeasuredRoofs;
  bulbOuts: BulbOut[];
  transit: Pick<TransitData, 'routes' | 'trips' | 'shapes'>;
}

/** What the page and the helpers pass to a job that's waiting for it. */
export interface Passed {
  /** From the page, a little later than the rest: the survey's trees and bushes (five numbers each), and what stands at downtown's corners, for them to curve round. */
  plants: { trees: number[]; bushes: number[]; posts: (Spot & { r?: number })[] };
  /** From the page: the landmarks' models, once downloaded (null if they couldn't be). */
  files: LandmarkFiles | null;
  /** From `approachJob` to `buildingJob`: its share of the buildings, and the garage doors on them. */
  share: Omit<BuildingLayer, 'mesh'> & { shape: PackedShape };
  driveways: { ruled: Driveway[]; garages: GaragesByDriveway };
  landmarks: PlacedLandmarks | null;
  /** And back. */
  doors: { frontDoors: HouseDoor[]; garages: GarageDoor[] };
}

/** What the jobs hand the page, each as soon as it's done. */
export interface Results {
  /** What the rest of the town needs to know of the buildings. */
  homes: Omit<BuildingLayer, 'mesh' | 'triangleOwner' | 'ranges' | 'usesSheet'> & { garages: GarageDoor[] };
  /** The driveways that weren't traced from photos, and the front walks. */
  approaches: { driveways: Driveway[]; walks: FrontWalk[]; others: ReturnType<typeof joinRealWalks>['others']; drivewayShape: PackedShape; walkShapes: Packed<FrontWalkShapes> };
  /** The buildings themselves, with the landmarks among them, unless those couldn't be read. */
  buildings: { shape: PackedShape; tree: SerializedBVH; owners: Uint32Array; ranges: BuildingLayer['ranges']; blocks: BuildingBlock[]; landmarks: LandmarkFinish | null };
  streets: { asphalt: PackedShape; markings: PackedShape; curbs: PackedShape; sidewalks: PackedShape };
  routes: { route: string; shape: PackedShape }[];
  wheat: PackedShape;
  trails: PackedShape;
  lots: { spaces: SpaceLine[]; lots: PackedShape; lines: PackedShape; curbs: PackedShape[] };
  yards: { ground: PackedShape; plants: PackedShape[] };
}

type Packed<T> = { [K in keyof T]: T[K] extends THREE.BufferGeometry ? PackedShape : T[K] extends THREE.BufferGeometry[] ? PackedShape[] : T[K] };

/** How a job hands things over. */
export interface Desk {
  /** Hands the page a result. */
  tell<K extends keyof Results>(name: K, result: Results[K]): void;
  /** Hands another job what it's waiting for. */
  pass<K extends keyof Passed>(name: K, value: Passed[K]): void;
  /** Waits for something passed to this one. */
  passed<K extends keyof Passed>(name: K): Promise<Passed[K]>;
}

/** The garage doors on some of the houses, for each driveway. */
type GaragesByDriveway = GarageDoor[][];

/** A garage door where a driveway runs straight up to a wide front wall. */
const garagesOn = (doors: readonly HouseDoor[], driveways: readonly Driveway[], groundAt: (x: number, z: number) => number): GaragesByDriveway =>
  driveways.map((way) => (way.garageWall ? garageDoorPlaces([way], doors, groundAt) : []));

/** (A way to work something out can't be handed over.) */
const plain = (doors: readonly HouseDoor[]): HouseDoor[] => doors.map(({ wallTop: _, ...door }) => door);

/** Which buildings each of the two jobs that build them does: about as much work each. */
const shareAt = (buildings: readonly unknown[]): number => Math.floor(buildings.length * 0.5);

/** The buildings, with the landmarks among them, and the houses' garage doors. */
export async function buildingJob(facts: Facts, desk: Desk): Promise<void> {
  const { map, tracedDriveways } = facts;
  useMeasuredRoofs(facts.houseRoofs);
  const terrain = Terrain.of(facts.terrain);
  const mine = buildBuildings(map.buildings, terrain, map.roads, map.places, tracedDriveways, { from: 0, to: shareAt(map.buildings) });
  const { shape, ...others } = await desk.passed('share'), { ruled, garages: onOthers } = await desk.passed('driveways');
  const onMine = garagesOn(mine.frontDoors, [...tracedDriveways, ...ruled], (x, z) => terrain.heightAt(x, z));
  const garages = onMine.flatMap((found, i) => (found.length ? found : onOthers[i]));
  const layer = joinShares(mine, { geometry: unpack(shape), ...others });
  const frontDoors = plain(layer.frontDoors);
  desk.pass('doors', { frontDoors, garages });
  desk.tell('homes', { frontDoors, garages, chimneys: layer.chimneys, trims: layer.trims, railings: layer.railings });

  const placed = await desk.passed('landmarks');
  const landmarks = placed && joinLandmarks(layer, placed);
  // Makes tapping buildings quick, and drawing only those in view possible.
  const { geometry } = layer.mesh, tree = computeBoundsTree.call(geometry) as MeshBVH;
  const blocks = sortIntoBlocks(geometry, layer.triangleOwner);
  desk.tell('buildings', { shape: pack(geometry), tree: MeshBVH.serialize(tree, { cloneBuffers: false }), owners: layer.triangleOwner, ranges: layer.ranges, blocks, landmarks });
}

/** The other share of the buildings; the driveways and front walks that go up to them; and the landmarks' models, read for `buildingJob`. */
export async function approachJob(facts: Facts, desk: Desk): Promise<void> {
  const { map, sides, bulbs, tracedDriveways, streetTrees } = facts;
  const terrain = Terrain.of(facts.terrain), groundAt = (x: number, z: number) => terrain.heightAt(x, z);
  useMeasuredRoofs(facts.houseRoofs);
  const { mesh, ...share } = buildBuildings(map.buildings, terrain, map.roads, map.places, tracedDriveways, { from: shareAt(map.buildings), to: map.buildings.length });
  desk.pass('share', { ...share, frontDoors: plain(share.frontDoors), shape: pack(mesh.geometry) });

  const plants = await desk.passed('plants');
  // Beside each storybook house without one traced from photos, a driveway kept off the trees and bushes the survey found.
  const trees = [...fromSurvey(plants.trees), ...streetTrees], bushes = fromSurvey(plants.bushes);
  const ruledDriveways = drivewayPlaces(map.buildings, map.roads, trees, bushes, sides, { ways: tracedDriveways, traced: yardTraced(REAL_YARDS) });
  const driveways = [...tracedDriveways, ...ruledDriveways];
  desk.pass('driveways', { ruled: ruledDriveways, garages: garagesOn(share.frontDoors, driveways, groundAt) });

  const files = await desk.passed('files');
  desk.pass('landmarks', files && await placeLandmarks(map.buildings, terrain, files).catch((err: unknown) => { console.error('Landmarks could not load', err); return null; }));

  // A walk from each house's front step out to the street where there's a clear run, or to the driveway where it meets one.
  const { frontDoors, garages } = await desk.passed('doors');
  const onLots = lotLanes(REAL_YARDS, map.roads, tracedDriveways);
  const traced = doorTraced(REAL_YARDS, map.buildings);
  const ruled = frontWalkPlaces(frontDoors.filter((d) => !garages.some((g) => garageCovers(g, d))), map.buildings, map.roads, trees, bushes, driveways, traced);
  const { walks, others } = joinRealWalks(ruled, REAL_YARDS, map.roads, bulbs, traced, groundAt);
  const shapes = frontWalkShapes(walks, terrain, others);
  desk.tell('approaches', {
    driveways: ruledDriveways, walks, others,
    // (Those on the lots traced between houses are laid as part of them.)
    drivewayShape: pack(drivewayGeometry(driveways.filter((d) => !onLots.driveways.has(d)), terrain)),
    walkShapes: { walks: pack(shapes.walks), steps: shapes.steps.map(pack), railings: shapes.railings },
  });
}

/** What lies on the ground all over town: streets, curbs, sidewalks, paths, fields, parking lots and yards. */
export async function groundJob(facts: Facts, desk: Desk): Promise<void> {
  const { map, sides, bulbs, tracedDriveways, transit } = facts;
  const terrain = Terrain.of(facts.terrain), groundAt = (x: number, z: number) => terrain.heightAt(x, z);
  // The streets as they're drawn: joined up where one stretch meets the next at an angle.
  // (The lanes and driveways on the lots traced between houses are laid as part of them, further down.)
  const onLots = lotLanes(REAL_YARDS, map.roads, tracedDriveways);
  const drawn = joinStreets(map.roads).map((road, i): MapRoad => (onLots.roads.has(map.roads[i]) ? { ...road, k: 'path' } : road));
  // The lanes across the shops' and campus's lots are laid as part of the lots, too.
  const lotAisles = lanesOnLots(drawn, map.areas);

  desk.tell('wheat', pack(wheatFieldGeometry(map, terrain)));
  // The streets, whose corners curve round what stands there; the page waits for these first.
  const { corners } = townCorners(map, sides, bulbs, facts.bulbOuts, (await desk.passed('plants')).posts);
  const { asphalt, markings } = roadShapes({ ...map, roads: drawn }, terrain, bulbs, corners, SITE_FIXES.flatMap((f) => f.concreteDrives ?? []), lotAisles);
  const tops = roadTopsOf(asphalt), streetTop = (x: number, z: number) => tops.at(x, z, groundAt(x, z) + 1) ?? groundAt(x, z);
  // Curbs where streets have sidewalks.
  const curbs = curbGeometry({ roads: drawn }, terrain, sides, bulbs, inPavedGap, { corners, streetTop });
  forgetStreetStrips();
  // The sidewalks around town, behind the curbs and along the mapped sidewalk paths.
  const walks = sidewalkLines(drawn, sides, bulbs, corners).flatMap(({ p, w }) => walkOffLanes(p, lotAisles.covers).map((piece) => ({ p: piece, w })));
  desk.tell('streets', { asphalt: pack(asphalt), markings: pack(markings), curbs: pack(curbs), sidewalks: pack(sidewalkGeometry(walks, terrain)) });

  desk.tell('routes', routeLines(transit, withRoadBridges(terrain, bridgeSpans(map, groundAt))).map(({ route, geometry }) => ({ route, shape: pack(geometry) })));
  // (No paths over the campus's own paving, which is laid in its true shapes.)
  const paths = pathsOffPaving(map.roads, onCampusPaving(campusWalks(campusPlaces())))
    .flatMap((road) => (road.k === 'path' && !road.b && !road.st ? walkOffLanes(road.p, lotAisles.covers, road.w / 2).map((p) => ({ ...road, p })) : [road]));
  desk.tell('trails', pack(trailGeometry(trailsOf({ roads: paths }), terrain)));

  const spaces = spaceLines(map, siteAisles(), siteIslands(), SLANTED_ROWS);
  desk.tell('lots', {
    spaces, lots: pack(lotGeometry(map, terrain, lotAisles.paving)), lines: pack(spaceLineGeometry(spaces, terrain)),
    curbs: lotCurbShapes(map, terrain, siteCurbLines()).map(pack),
  });
  desk.tell('yards', {
    ground: pack(yardGroundGeometry(terrain, REAL_YARDS, [...lanePaving(onLots), ...lotMouths(REAL_YARDS, map.roads, bulbs)])),
    plants: yardPlantShapes(groundAt, REAL_YARDS).map(pack),
  });
}

/** Every job, for a helper to be told which is its. */
export const JOBS = { buildings: buildingJob, approaches: approachJob, ground: groundJob };
export type JobName = keyof typeof JOBS;
