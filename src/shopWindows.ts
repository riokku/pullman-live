import * as THREE from 'three';
import type { MapBuilding } from './data';
import { NIGHT_UNIFORM } from './dayNight';
import { landmarkBuildings, LANDMARKS } from './landmarks';
import { lowestGround } from './landmarkModels';
import { paintDisplay, type DisplayKind } from './shopDisplays';
import PANES from './shopPanes.json';
import type { Terrain } from './terrain';

/**
 * Something to see in downtown's shop windows: each shop's own things behind its glass, by who's really
 * there (decision 0370). `tools/shop-windows.mjs` measures the glass of the hand-made models. Each window
 * is one flat picture just in front of it, and they're all in one sheet, so downtown's windows are one
 * draw call.
 */

export type ShopStem = keyof typeof PANES;

/** One window: the middle of its foot on the map, how far that is above its building's ground, its size (metres) and which way it looks (radians, 0 is south). */
export interface Pane { shop: ShopStem; x: number; z: number; bottom: number; width: number; height: number; facing: number; kind: DisplayKind; /** How far out the leaning glass is at each place on it (centimetres), a row at a time from the foot up. */ lean: readonly number[] }

/** Who's behind each model's windows, from the map's own list of shops. `plain` where we don't know: a blind and some plants. */
const WHO: Record<ShopStem, (x: number, z: number) => DisplayKind> = {
  neills_coffee: () => 'coffee',
  neills_flowers: (x) => (x < -274 ? 'flowers' : 'glasses'), // Neill's Flowers, then Pullman Vision Source
  main_north_shop: () => 'plain',
  main_red_brick_block: () => 'plain',
  creative_image_studio: () => 'dresses', // Chérie Amour
  main_grand_corner_shop: () => 'plain',
  ricos: () => 'bar',
  hitek_nails: () => 'sushi', // Shiki (the model has its neighbour's name)
  dregs_block: (x, z) => (z > 136 ? (x < -240 ? 'pups' : 'plain') : z < 124 ? 'thrift' : 'plain'), // Pups & Cups on Main, DREGS at the far end of Kamiaken
  market_on_main: () => 'produce',
  bridgeway_centre_west: () => 'salon', // Identity Salon
  bridgeway_centre_corner: () => 'dining', // Mela
  bl_bicycles: () => 'bicycles',
  jh_printing: () => 'printing',
  saunders_interiors: () => 'furnishings',
  main_grey_shop: () => 'trophies', // Northwest Engraving Service
  brused_books: () => 'books',
  main_buff_brick_three_storey: () => 'plain',
  black_cypress_block: (x) => (x < -314 ? 'plain' : 'dining'), // The Black Cypress
  town_centre: (_x, z) => (z < 178 ? 'jewels' : 'plain'), // Sam Dial Jewelers
  etsi_bravo_corner: () => 'bar',
};

export const SHOP_PANES: readonly Pane[] = (Object.keys(WHO) as ShopStem[]).flatMap((shop) =>
  PANES[shop].map(([x, z, bottom, width, height, facing, ...lean]) => ({ shop, x, z, bottom, width, height, facing, lean, kind: WHO[shop](x, z) })));

/** How many places across and up the glass is measured at, less one: as in `tools/shop-windows.mjs`. */
export const COLUMNS = 4, ROWS = 3;

/** How far in front of the glass a picture sits (metres): behind the frames and the names lettered on the glass. */
const OFF = 0.02;
/** Space between pictures in the sheet (pixels), so one never shows at another's edge. */
const GAP = 4;

/** Where each window's picture goes in a square sheet: rows of pictures, all drawn to one scale. */
export function layOut(panes: readonly Pick<Pane, 'width' | 'height'>[], sheet: number): { scale: number; places: { x: number; y: number }[] } {
  const order = panes.map((_, i) => i).sort((a, b) => panes[b].height - panes[a].height);
  for (let scale = 200; ; scale *= 0.97) {
    const places: { x: number; y: number }[] = [];
    let x = GAP, y = GAP, row = 0;
    for (const i of order) {
      const w = panes[i].width * scale, h = panes[i].height * scale;
      if (x + w + GAP > sheet) { x = GAP; y += row + GAP; row = 0; }
      places[i] = { x, y };
      x += w + GAP;
      row = Math.max(row, h);
    }
    if (y + row + GAP <= sheet) return { scale, places };
  }
}

/** A square's two triangles. */
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;

/** Every shop window's display, in one mesh. `sheet` is the size of its picture (pixels). */
export function shopWindows(buildings: MapBuilding[], terrain: Terrain, sheet: number): THREE.Mesh {
  const replaced = landmarkBuildings(buildings), feet = new Map<ShopStem, number>();
  LANDMARKS.forEach(({ model }, i) => {
    const shop = model.slice(model.lastIndexOf('/') + 1, -4) as ShopStem;
    if (shop in WHO && replaced[i] >= 0) feet.set(shop, lowestGround(buildings[replaced[i]].p, terrain));
  });
  const panes = SHOP_PANES.filter((pane) => feet.has(pane.shop)), { scale, places } = layOut(panes, sheet);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sheet;
  const pen = canvas.getContext('2d')!, positions: number[] = [], normals: number[] = [], uvs: number[] = [];
  panes.forEach((pane, i) => {
    const { width, height, facing } = pane, { x: px, y: py } = places[i];
    pen.save();
    pen.beginPath();
    pen.rect(px, py, width * scale, height * scale);
    pen.clip();
    pen.setTransform(scale, 0, 0, -scale, px, py + height * scale);
    paintDisplay(pen, pane.kind, width, height, 3701 + i * 17);
    pen.restore();
    const ax = Math.cos(facing), az = -Math.sin(facing), ox = Math.sin(facing), oz = Math.cos(facing), foot = feet.get(pane.shop)! + pane.bottom;
    for (let n = 0; n < COLUMNS * ROWS * 6; n++) {
      const [across, over] = CORNERS[n % 6], square = Math.floor(n / 6), column = (square % COLUMNS) + across, row = Math.floor(square / COLUMNS) + over;
      const side = column / COLUMNS, up = row / ROWS, along = (side - 0.5) * width, out = OFF + pane.lean[row * (COLUMNS + 1) + column] / 100;
      positions.push(pane.x + ax * along + ox * out, foot + up * height, pane.z + az * along + oz * out);
      normals.push(ox, 0, oz);
      uvs.push((px + side * width * scale) / sheet, 1 - (py + (1 - up) * height * scale) / sheet);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // The room's own light: a little by day, so the sunny side doesn't drown it, and warm after dark.
  const material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffe2b4', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'shop-windows';
  mesh.receiveShadow = true;
  mesh.onBeforeRender = () => { material.emissiveIntensity = 0.42 + 0.5 * NIGHT_UNIFORM.value; };
  return mesh;
}
