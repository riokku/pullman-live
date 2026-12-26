import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { footprint, type BuildingLayer } from './buildings';
import type { MapBuilding } from './data';
import { landmarkBuildings, LANDMARKS } from './landmarks';
import { type AtlasBand, atlasUv, LAMP, PAINTED, paintAtlas, showPaintedSurfaces, stackBands } from './paintedAtlas';
import { SHEET_URL, SWATCH_BASE, swatchOf } from './paintedSheet';
import type { Terrain } from './terrain';

/** The landmarks' model files, in the order of `LANDMARKS`; null for one whose building isn't on the map. */
export type LandmarkFiles = (ArrayBuffer | null)[];

/** The landmarks' models, placed on the map and ready to join the buildings. */
export interface PlacedLandmarks {
  parts: (Required<LandmarkPart> & { painted: Float32Array })[];
  /** Where each one's roof edge is, by building, for the December string lights. */
  roofs: Map<number, number>;
  /** The painted landmarks' pictures and their places in the atlas. */
  pictures: { pictures: CanvasImageSource[]; height: number; bands: AtlasBand[] } | null;
}

/** What the buildings need to be drawn with, once the landmarks are in. */
export interface LandmarkFinish extends Omit<PlacedLandmarks, 'parts'> {
  /** Whether anything's painted with the shared sheet, or at all. */
  usesSheet: boolean;
  painted: boolean;
}

/** Reads the landmarks' models and places them on the map. Like `joinLandmarks`, it draws nothing, so a helper can do it (see `ahead/`). */
export async function placeLandmarks(buildings: MapBuilding[], terrain: Terrain, files: LandmarkFiles): Promise<PlacedLandmarks> {
  const replaced = landmarkBuildings(buildings), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const models = await Promise.all(files.map(async (file) => (file ? (await loader.parseAsync(file, '')).scene : null)));
  const placed = LANDMARKS.flatMap((landmark, i) => {
    const index = replaced[i], model = models[i];
    if (index < 0 || !model) return [];
    model.position.set(landmark.x, lowestGround(buildings[index].p, terrain), landmark.z);
    model.rotation.y = -THREE.MathUtils.degToRad(landmark.rotationDegrees);
    model.updateMatrixWorld(true);
    return [{ index, ...flattenModel(model) }];
  });
  const pictures = placePictures(placed), roofs = new Map<number, number>();
  for (const part of placed) {
    const roof = roofEdge(part.positions, footprint(buildings[part.index].p));
    if (roof !== null) roofs.set(part.index, roof);
  }
  const parts = placed.map((p) => ({
    index: p.index, positions: new Float32Array(p.positions), colours: new Float32Array(p.colours),
    windowless: new Float32Array(p.windowless), painted: new Float32Array(p.painted), paintedUv: new Float32Array(p.paintedUv),
  }));
  return { parts, roofs, pictures };
}

/**
 * Adds the landmark models to the buildings mesh, standing in for the blocks
 * `buildBuildings` left out. Joining them to that mesh keeps the town one draw call, and tapping
 * and highlighting a landmark work exactly as they do for any other building.
 */
export function joinLandmarks(layer: BuildingLayer, { parts, roofs, pictures }: PlacedLandmarks): LandmarkFinish {
  // The storybook houses (houseKit.ts) are painted with the sheet too.
  const usesSheet = layer.usesSheet || parts.some((part) => part.painted.some((mark) => mark >= SWATCH_BASE));
  // All at once: each addition copies the whole town's buildings, so one copy instead of one per landmark.
  appendTriangles(layer, parts);
  return { roofs, pictures, usesSheet, painted: pictures !== null || usesSheet || parts.some((part) => part.painted.includes(LAMP)) };
}

/** Puts the painted landmarks' pictures and the shared sheet on the buildings. */
export async function finishLandmarks(material: THREE.Material, { pictures, usesSheet, painted }: LandmarkFinish): Promise<void> {
  if (!painted) return;
  const sheet = usesSheet ? await loadSheet() : new THREE.Texture();
  showPaintedSurfaces(material, pictures ? paintAtlas(pictures.pictures, pictures.height, pictures.bands) : new THREE.Texture(), sheet);
}

/** The shared painted sheet (paintedSheet.ts). Its tiles are brightness, not colour, so it is read as plain numbers. */
async function loadSheet(): Promise<THREE.Texture> {
  const sheet = await new THREE.TextureLoader().loadAsync(SHEET_URL);
  sheet.flipY = false; // Like glTF: the top row of the picture is v = 0.
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

/** A vertex counts as on a wall's top edge within this distance of the outline, sideways (metres). */
const ROOF_EDGE_REACH = 0.6;

/**
 * How high a model's roof edge is: along each wall of the outline, the top of the model there,
 * then the middle of those by wall length (a weighted median). So a tower, a chimney or a sign
 * on one wall doesn't lift the whole roof line. Null if no part of the model reaches the outline.
 */
export function roofEdge(positions: ArrayLike<number>, ring: [number, number][]): number | null {
  const walls: { top: number; length: number }[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 0.01) continue;
    let top = -Infinity;
    for (let v = 0; v < positions.length; v += 3) {
      const x = positions[v], y = positions[v + 1], z = positions[v + 2];
      const t = Math.min(Math.max(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / (length * length), 0), 1);
      if (y > top && Math.hypot(x - (x0 + (x1 - x0) * t), z - (z0 + (z1 - z0) * t)) <= ROOF_EDGE_REACH) top = y;
    }
    if (top > -Infinity) walls.push({ top, length });
  }
  if (walls.length === 0) return null;
  walls.sort((a, b) => a.top - b.top);
  const half = walls.reduce((sum, w) => sum + w.length, 0) / 2;
  let along = 0;
  for (const wall of walls) {
    along += wall.length;
    if (along >= half) return wall.top;
  }
  return walls[walls.length - 1].top;
}

/** The lowest ground under a footprint's corners, so the model never floats on a slope. */
export function lowestGround(footprint: number[], terrain: Pick<Terrain, 'heightAt'>): number {
  let lowest = Infinity;
  for (let i = 0; i < footprint.length; i += 2) lowest = Math.min(lowest, terrain.heightAt(footprint[i], footprint[i + 1]));
  return lowest;
}

/**
 * A model's material whose name ends in this has no windows (a tank, a smokestack), so the
 * map draws no lit windows on it at night.
 */
export const WINDOWLESS_SUFFIX = '_windowless';

/**
 * A model's material whose name ends in this is a lamp (a marquee's light bulbs, a lantern): its
 * own plain colour by day, glowing warm at night, with no lit windows drawn on it.
 */
export const LAMP_SUFFIX = '_lamp';

/**
 * How the map draws a model's surface: painted with its own picture, painted with a tile of the
 * shared sheet, a lamp or plain, and whether it gets made-up lit windows.
 */
export function surfaceMarks(materialName: string, hasPicture: boolean): { surface: number; windowless: number } {
  // A painted surface has its own painted windows: no made-up lit windows on top.
  if (hasPicture) return { surface: PAINTED, windowless: 1 };
  const swatch = swatchOf(materialName);
  if (swatch !== null) return { surface: SWATCH_BASE + swatch, windowless: 1 };
  if (materialName.endsWith(LAMP_SUFFIX)) return { surface: LAMP, windowless: 1 };
  return { surface: 0, windowless: materialName.endsWith(WINDOWLESS_SUFFIX) ? 1 : 0 };
}

/** A placed model's triangles, and its hand-painted picture if it has one. */
interface FlatModel {
  positions: number[];
  colours: number[];
  windowless: number[];
  /** For each vertex: PAINTED on a hand-painted surface, LAMP on a lamp, SWATCH_BASE + a tile's number on a tiled one, else 0. */
  painted: number[];
  /** Each vertex's place in the model's own picture; turned into its place in the atlas by `placePictures`. */
  paintedUv: number[];
  picture: CanvasImageSource | null;
}

/**
 * Finds the hand-painted landmarks' pictures places in one shared atlas (a picture used by several
 * models only once), and moves each model's picture positions into its band. Null if none is painted.
 */
function placePictures(models: FlatModel[]): LandmarkFinish['pictures'] {
  const pictures = [...new Set(models.map((m) => m.picture).filter((p): p is CanvasImageSource => p !== null))];
  if (pictures.length === 0) return null;
  const { height, bands } = stackBands(pictures.map(pictureSize));
  for (const model of models) {
    if (!model.picture) continue;
    const band = bands[pictures.indexOf(model.picture)];
    for (let i = 0; i < model.paintedUv.length; i += 2) {
      [model.paintedUv[i], model.paintedUv[i + 1]] = atlasUv(model.paintedUv[i], model.paintedUv[i + 1], band);
    }
  }
  return { pictures, height, bands };
}

function pictureSize(picture: CanvasImageSource): { width: number; height: number } {
  const p = picture as { width: number | SVGAnimatedLength; height: number | SVGAnimatedLength };
  return typeof p.width === 'number' && typeof p.height === 'number' ? { width: p.width, height: p.height } : { width: 1024, height: 1024 };
}

/**
 * Every triangle of a placed model in map coordinates, coloured by its material and its vertex
 * colours (the painted light on a tiled surface), or marked painted if it has a picture.
 */
function flattenModel(root: THREE.Object3D): FlatModel {
  const positions: number[] = [];
  const colours: number[] = [];
  const windowless: number[] = [];
  const painted: number[] = [];
  const paintedUv: number[] = [];
  let picture: CanvasImageSource | null = null;
  const v = new THREE.Vector3();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const uv = geometry.getAttribute('uv');
    const map = material.map && uv ? (material.map.image as CanvasImageSource) : null;
    if (map) picture = map;
    // A painted surface takes all its colour from the picture.
    const colour = map ? new THREE.Color(1, 1, 1) : material.color ?? new THREE.Color('#ffffff');
    const marks = surfaceMarks(material.name, map !== null);
    const tiled = marks.surface >= SWATCH_BASE && uv !== undefined;
    const shade = geometry.getAttribute('color');
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      const vertex = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(position, vertex).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      if (shade) colours.push(colour.r * shade.getX(vertex), colour.g * shade.getY(vertex), colour.b * shade.getZ(vertex));
      else colours.push(colour.r, colour.g, colour.b);
      windowless.push(marks.windowless);
      painted.push(marks.surface);
      if (map || tiled) paintedUv.push(uv.getX(vertex), uv.getY(vertex));
      else paintedUv.push(0, 0);
    }
  });
  return { positions, colours, windowless, painted, paintedUv, picture };
}

/** A placed model's triangles, to become building `index`'s shape. */
export interface LandmarkPart {
  index: number;
  positions: ArrayLike<number>;
  colours: ArrayLike<number>;
  /** 1 for each vertex on a surface with no windows, else 0 (left out: all have windows). */
  windowless?: ArrayLike<number>;
  /** For each vertex: PAINTED on a hand-painted surface, LAMP on a lamp, else 0 (left out: none is either). */
  painted?: ArrayLike<number>;
  /** Each vertex's place in the painted atlas, two numbers each (left out: none is painted). */
  paintedUv?: ArrayLike<number>;
}

/**
 * Adds models to the buildings mesh, each as its building's shape. The town's existing triangles
 * keep their lighting directions; only the new triangles get theirs worked out.
 */
export function appendTriangles(layer: BuildingLayer, parts: LandmarkPart[]): void {
  if (parts.length === 0) return;
  const old = layer.mesh.geometry;
  const oldPositions = old.getAttribute('position').array as Float32Array;
  const oldColours = old.getAttribute('color').array as Float32Array;
  const oldNormals = old.getAttribute('normal')?.array as Float32Array | undefined;
  const oldWindowless = old.getAttribute('windowless')?.array as Float32Array | undefined;
  const oldPainted = old.getAttribute('painted')?.array as Float32Array | undefined;
  const oldPaintedUv = old.getAttribute('paintedUv')?.array as Float32Array | undefined;
  const added = parts.reduce((sum, p) => sum + p.positions.length, 0);

  const positions = new Float32Array(oldPositions.length + added);
  const colours = new Float32Array(oldColours.length + added);
  const normals = new Float32Array(oldPositions.length + added);
  const windowless = new Float32Array((oldPositions.length + added) / 3);
  if (oldWindowless) windowless.set(oldWindowless);
  const painted = new Float32Array((oldPositions.length + added) / 3);
  const paintedUv = new Float32Array(((oldPositions.length + added) / 3) * 2);
  if (oldPainted) painted.set(oldPainted);
  if (oldPaintedUv) paintedUv.set(oldPaintedUv);
  positions.set(oldPositions);
  colours.set(oldColours);
  if (oldNormals) normals.set(oldNormals);
  const owners = new Uint32Array((oldPositions.length + added) / 9);
  owners.set(layer.triangleOwner);

  let at = oldPositions.length;
  for (const part of parts) {
    positions.set(part.positions, at);
    colours.set(part.colours, at);
    if (part.windowless) windowless.set(part.windowless, at / 3);
    if (part.painted) painted.set(part.painted, at / 3);
    if (part.paintedUv) paintedUv.set(part.paintedUv, (at / 3) * 2);
    const start = at / 9;
    const count = part.positions.length / 9;
    owners.fill(part.index, start, start + count);
    layer.ranges[part.index] = { start, count };
    at += part.positions.length;
  }
  faceNormals(positions, normals, oldNormals ? oldPositions.length : 0);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('windowless', new THREE.BufferAttribute(windowless, 1));
  geometry.setAttribute('painted', new THREE.BufferAttribute(painted, 1));
  geometry.setAttribute('paintedUv', new THREE.BufferAttribute(paintedUv, 2));
  layer.mesh.geometry = geometry;
  old.dispose();
  layer.triangleOwner = owners;
}

/** Flat lighting directions for each triangle from `from` on (the same as computeVertexNormals gives unshared triangles). */
function faceNormals(positions: Float32Array, normals: Float32Array, from: number): void {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = from; i < positions.length; i += 9) {
    a.fromArray(positions, i);
    b.fromArray(positions, i + 3).sub(a);
    c.fromArray(positions, i + 6).sub(a);
    b.cross(c).normalize();
    for (let k = 0; k < 3; k++) b.toArray(normals, i + k * 3);
  }
}
