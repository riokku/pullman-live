import * as THREE from 'three';
import type { MapData } from './data';
import type { Terrain } from './terrain';
import plank from './ui/plank-teal.webp';

const DIRECTIONS: Record<string, string> = { Northeast: 'NE', Northwest: 'NW', Southeast: 'SE', Southwest: 'SW', North: 'N', South: 'S', East: 'E', West: 'W' };
const KINDS: Record<string, string> = {
  Street: 'St', Avenue: 'Ave', Drive: 'Dr', Road: 'Rd', Boulevard: 'Blvd', Lane: 'Ln', Court: 'Ct',
  Place: 'Pl', Highway: 'Hwy', Parkway: 'Pkwy', Circle: 'Cir', Terrace: 'Ter', Loop: 'Loop', Way: 'Way',
};

/** "Northeast Main Street" → "NE Main St", the way street signs write it. */
export function shortStreetName(name: string): string {
  const words = name.split(' ');
  if (words.length > 1 && DIRECTIONS[words[0]]) words[0] = DIRECTIONS[words[0]];
  const last = words.length - 1;
  if (last > 0 && KINDS[words[last]]) words[last] = KINDS[words[last]];
  return words.join(' ');
}

/** Where to put labels: along each named street, about every 320 m, never two of the same name too close. */
export function labelSpots(roads: MapData['roads']): { name: string; x: number; z: number }[] {
  const spots: { name: string; x: number; z: number }[] = [];
  const EVERY = 320, APART = 260;
  for (const road of roads) {
    if (!road.n || road.k === 'path' || road.k === 'service') continue;
    const name = shortStreetName(road.n);
    let walked = 0, next = 90;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const ax = road.p[i], az = road.p[i + 1], bx = road.p[i + 2], bz = road.p[i + 3];
      const length = Math.hypot(bx - ax, bz - az);
      while (walked + length >= next) {
        const t = (next - walked) / length;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (!spots.some((s) => s.name === name && Math.hypot(s.x - x, s.z - z) < APART)) spots.push({ name, x, z });
        next += EVERY;
      }
      walked += length;
    }
  }
  return spots;
}

/**
 * Street names that appear as you zoom in, each on a painted board like a street sign. All labels
 * are one mesh, drawn from one picture of every name, so they cost about the same as one object.
 */
export async function buildStreetNames(map: MapData, terrain: Terrain): Promise<THREE.Mesh> {
  const spots = labelSpots(map.roads);
  const names = [...new Set(spots.map((s) => s.name))];

  // Pack every name into one picture, row by row.
  const FONT_PX = 29, ROW = 48, WIDTH = 2048, PAD = 17;
  const measure = document.createElement('canvas').getContext('2d')!;
  const font = `800 ${FONT_PX}px "Alegreya Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
  const board = new Image();
  board.src = plank;
  // Without the lettering or the board, names still show in a standard font on plain teal.
  await Promise.allSettled([document.fonts.load(font), board.decode()]);
  measure.font = font;
  const boxes = new Map<string, { x: number; y: number; w: number }>();
  let x = 0, y = 0;
  for (const name of names) {
    const w = Math.ceil(measure.measureText(name).width) + PAD * 2;
    if (x + w > WIDTH) { x = 0; y += ROW; }
    boxes.set(name, { x, y, w });
    x += w;
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = THREE.MathUtils.ceilPowerOfTwo(y + ROW);
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  for (const [name, box] of boxes) {
    drawBoard(ctx, board, box.x + 1, box.y + 2, box.w - 2, ROW - 4);
    ctx.fillStyle = 'rgba(3, 22, 28, 0.8)';
    ctx.fillText(name, box.x + PAD + 1, box.y + ROW / 2 + 3);
    ctx.fillStyle = '#fff0cc';
    ctx.fillText(name, box.x + PAD, box.y + ROW / 2 + 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // One quad per label: the centre, which corner, and where its name is in the picture.
  const centres: number[] = [], corners: number[] = [], uvs: number[] = [], sizes: number[] = [], indices: number[] = [];
  spots.forEach((spot, i) => {
    const box = boxes.get(spot.name)!;
    const cy = terrain.heightAt(spot.x, spot.z) + 4;
    const u0 = box.x / WIDTH, u1 = (box.x + box.w) / WIDTH;
    const v0 = 1 - (box.y + ROW) / canvas.height, v1 = 1 - box.y / canvas.height;
    for (const [cx, cz, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      centres.push(spot.x, cy, spot.z);
      corners.push(cx, cz);
      uvs.push(u, v);
      sizes.push(box.w / ROW, 1);
    }
    const k = i * 4;
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(centres, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 2));
  geometry.setIndex(indices);

  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uPixel: { value: 2 / innerHeight } },
    vertexShader: `
      attribute vec2 corner;
      attribute vec2 size;
      uniform float uPixel;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float distance = -mv.z;
        // Names show up as you zoom in, and fade out further away.
        vFade = 1.0 - smoothstep(650.0, 950.0, distance);
        // Keep the boards about 19 pixels tall on screen at any distance.
        float height = 19.0 * uPixel * distance / projectionMatrix[1][1];
        mv.xy += corner * vec2(size.x, size.y) * height * 0.5;
        gl_Position = projectionMatrix * mv;
        // Judged as if a little nearer, so the houses beside a street don't cut its name in half.
        vec4 nearer = projectionMatrix * vec4(mv.xy, min(mv.z + 28.0, -1.0), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;
        if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vUv = uv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a * vFade < 0.02) discard;
        gl_FragColor = vec4(c.rgb, c.a * vFade);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'street-names';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** Draws the plank at any width: its ends keep their shape and only the middle stretches. */
function drawBoard(ctx: CanvasRenderingContext2D, board: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  if (!board.naturalWidth) {
    ctx.fillStyle = '#16565f';
    ctx.fillRect(x, y, w, h);
    return;
  }
  const { naturalWidth: W, naturalHeight: H } = board;
  const end = H / 2, shown = h / 2;
  ctx.drawImage(board, 0, 0, end, H, x, y, shown, h);
  ctx.drawImage(board, end, 0, W - 2 * end, H, x + shown, y, w - 2 * shown, h);
  ctx.drawImage(board, W - end, 0, end, H, x + w - shown, y, shown, h);
}
