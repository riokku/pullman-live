import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import type { StreetSides } from './curbs';
import { offsetLine } from './lines';
import { PALETTE } from './palette';
import { runs } from './neighbourhoodSidewalks';
import { seededRandom } from './random';
import type { Terrain } from './terrain';

/** How much wider than its channel the strip of tall bank grass along a river or creek is (m, both sides together). */
function bankGrassWidth(channel: number): number {
  return channel >= 6 ? 12 : 7;
}

/** Direction shadows fall in (map meters per meter of height): toward the north-east. */
export const SHADOW_DIRECTION = { x: 0.45, z: -0.55 };

/**
 * Paints the ground colours (fields, parks, water, sidewalks, soft building
 * shadows) into one big texture draped over the terrain, and keeps a mask of
 * where trees may grow.
 */
export class GroundPainter {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mask: CanvasRenderingContext2D;
  private maskPixels?: Uint8ClampedArray;
  private readonly terrain: Terrain;
  private readonly scale: number;
  private readonly maskScale: number;
  /** When set, soft shadows go on their own see-through layer, so they can fade where real shadows take over. */
  readonly shadowCanvas: HTMLCanvasElement | null = null;
  private readonly shadowCtx: CanvasRenderingContext2D;
  private readonly shadowScale: number;

  constructor(terrain: Terrain, textureSize: number, separateShadows = false) {
    this.terrain = terrain;
    const width = terrain.maxX - terrain.minX;
    const height = terrain.maxZ - terrain.minZ;
    this.scale = textureSize / Math.max(width, height);
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.ctx = this.canvas.getContext('2d')!;
    const maskCanvas = document.createElement('canvas');
    this.maskScale = 1 / 3; // one mask pixel per 3 m
    maskCanvas.width = Math.round(width * this.maskScale);
    maskCanvas.height = Math.round(height * this.maskScale);
    this.mask = maskCanvas.getContext('2d', { willReadFrequently: true })!;
    this.shadowScale = this.scale;
    this.shadowCtx = this.ctx;
    if (separateShadows) {
      // Half the detail is plenty for soft shadows.
      this.shadowScale = this.scale / 2;
      this.shadowCanvas = document.createElement('canvas');
      this.shadowCanvas.width = Math.round(width * this.shadowScale);
      this.shadowCanvas.height = Math.round(height * this.shadowScale);
      this.shadowCtx = this.shadowCanvas.getContext('2d')!;
    }
  }

  /** @param sides each street's sides, from `streetSides` (all with sidewalks if not given) */
  paint(map: MapData, sides?: readonly (StreetSides | null)[]): void {
    const { ctx, mask } = this;
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    mask.fillStyle = '#fff';
    mask.fillRect(0, 0, mask.canvas.width, mask.canvas.height);
    this.speckle();

    const order: MapData['areas'][number]['k'][] = ['farm', 'grass', 'wood', 'park', 'pitch', 'parking', 'water'];
    // (Water is painted again in paintBanks, after its banks.)
    for (const kind of order) {
      for (const area of map.areas) {
        if (area.k !== kind) continue;
        // Sports fields and parking lots are laid over the ground with their own surface and lines (sportsFields.ts, parkingLots.ts).
        if (kind !== 'pitch' && kind !== 'parking') this.fillPolygon(ctx, this.scale, area.p, PALETTE[kind]);
        if (kind !== 'park' && kind !== 'grass' && kind !== 'wood') this.fillPolygon(mask, this.maskScale, area.p, '#000');
        if (kind === 'wood') this.fillPolygon(mask, this.maskScale, area.p, '#0f0');
        if (kind === 'park') this.fillPolygon(mask, this.maskScale, area.p, '#ff0');
      }
    }
    // Playgrounds' wood chips, over the park's grass.
    for (const playground of map.playgrounds ?? []) this.fillPolygon(ctx, this.scale, playground, PALETTE.woodChips);
    // Dog runs' bare, trodden ground.
    for (const run of map.dogParks ?? []) this.fillPolygon(ctx, this.scale, run, PALETTE.packedDirt);
    this.paintBanks(map);
    for (const river of map.waterways) this.strokeLine(mask, this.maskScale, river.p, river.w + 4, '#000');
    map.roads.forEach((road, i) => {
      if (road.k === 'path') {
        // A sidewalk mapped as its own path is concrete (laid as slabs by neighbourhoodSidewalks.ts, but downtown);
        // other paths are laid as trails over the ground (trails.ts), so they're crisp up close.
        if (road.f) for (const run of runs(road.p, true)) this.strokeLine(ctx, this.scale, run, 1.8, PALETTE.sidewalk);
        this.strokeLine(mask, this.maskScale, road.p, road.w + 2, '#000');
      } else {
        const sidewalk = road.k === 'service' ? 1.5 : 4.5;
        this.paintVerge(road, road.k === 'service' ? null : sides?.[i] ?? null);
        this.strokeLine(mask, this.maskScale, road.p, road.w + sidewalk + 3, '#000');
      }
    });
    for (const rail of map.rails) this.strokeLine(ctx, this.scale, rail.p, 3, PALETTE.rail);

    // Soft shadows: each footprint swept away from the sun.
    const shade = this.shadowCtx;
    shade.fillStyle = 'rgba(40, 50, 30, 0.16)';
    for (const b of map.buildings) {
      const reach = Math.min(b.h, 30);
      for (let s = 1; s <= 4; s++) {
        const t = (reach * s) / 4;
        this.tracePolygon(shade, this.shadowScale, b.p, SHADOW_DIRECTION.x * t, SHADOW_DIRECTION.z * t);
        shade.fill();
      }
      this.fillPolygon(mask, this.maskScale, b.p, '#000', 4);
    }
  }

  /**
   * The river and creeks' channels, as in photos of them: a strip of tall
   * grass along each bank, a muddy edge and the bed under the water (the
   * water itself is drawn on top, in `water.ts`). Ponds get a muddy edge too.
   * Small creeks that run only in wet months are a grassy dip.
   */
  private paintBanks(map: MapData): void {
    const { ctx, scale } = this;
    // Each layer for every waterway before the next, so one creek's grass doesn't cover another's bed.
    for (const river of map.waterways) this.strokeLine(ctx, scale, river.p, river.w + bankGrassWidth(river.w), PALETTE.bankGrass);
    for (const pond of map.areas) if (pond.k === 'water') this.strokeLine(ctx, scale, pond.p, 5, PALETTE.bankGrass, true);
    for (const river of map.waterways) {
      if (river.d) this.strokeLine(ctx, scale, river.p, river.w * 0.6, PALETTE.dryCreek);
      else this.strokeLine(ctx, scale, river.p, river.w + 1.5, PALETTE.mud);
    }
    for (const pond of map.areas) if (pond.k === 'water') this.strokeLine(ctx, scale, pond.p, 2.5, PALETTE.mud, true);
    for (const river of map.waterways) if (!river.d) this.strokeLine(ctx, scale, river.p, river.w, PALETTE.water);
    for (const pond of map.areas) if (pond.k === 'water') this.fillPolygon(ctx, scale, pond.p, PALETTE.water);
  }

  /**
   * What's along a street's edges: a sidewalk right behind the curb, nothing but grass (where
   * the sidewalk is its own path, past a grass strip), or a gravel shoulder out of town.
   * Service roads (alleys, car parks) keep a thin pale edge.
   */
  private paintVerge(road: MapData['roads'][number], sides: StreetSides | null): void {
    const { ctx, scale } = this;
    if (!sides) {
      this.strokeLine(ctx, scale, road.p, road.w + (road.k === 'service' ? 1.5 : 4.5), PALETTE.sidewalk);
      return;
    }
    // Sidewalks behind the curb are laid as slabs (neighbourhoodSidewalks.ts), except downtown, where they're painted here.
    if (sides.left === 'y' && sides.right === 'y') {
      for (const run of runs(road.p, true)) this.strokeLine(ctx, scale, run, road.w + 4.5, PALETTE.sidewalk);
      return;
    }
    this.strokeLine(ctx, scale, road.p, road.w + 0.6, PALETTE.shoulder);
    for (const side of [-1, 1] as const) {
      const kind = side < 0 ? sides.left : sides.right;
      if (kind === 'y') for (const run of runs(offsetLine(road.p, road.w / 2 + 1.125, side), true)) this.strokeLine(ctx, scale, run, 2.25, PALETTE.sidewalk);
      if (kind === 'n') this.strokeLine(ctx, scale, offsetLine(road.p, road.w / 2 + 0.5, side), 1, PALETTE.shoulder);
    }
  }

  /** Adds a soft round shadow, e.g. under a tree. */
  shadowAt(x: number, z: number, radius: number, height: number): void {
    const ctx = this.shadowCtx, scale = this.shadowScale;
    const cx = (x + SHADOW_DIRECTION.x * height * 0.6 - this.terrain.minX) * scale;
    const cy = (z + SHADOW_DIRECTION.z * height * 0.6 - this.terrain.minZ) * scale;
    ctx.fillStyle = 'rgba(30, 50, 20, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * scale, radius * scale * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** What grows at a point: 'blocked', 'wood', 'park' or 'open'. */
  groundAt(x: number, z: number): 'blocked' | 'wood' | 'park' | 'open' {
    if (!this.maskPixels) this.maskPixels = this.mask.getImageData(0, 0, this.mask.canvas.width, this.mask.canvas.height).data;
    const px = Math.floor((x - this.terrain.minX) * this.maskScale);
    const py = Math.floor((z - this.terrain.minZ) * this.maskScale);
    if (px < 0 || py < 0 || px >= this.mask.canvas.width || py >= this.mask.canvas.height) return 'blocked';
    const i = (py * this.mask.canvas.width + px) * 4;
    const [r, g, b] = [this.maskPixels[i], this.maskPixels[i + 1], this.maskPixels[i + 2]];
    if (r < 128 && g < 128) return 'blocked';
    if (r < 128) return 'wood';
    if (b < 128) return 'park';
    return 'open';
  }

  texture(maxAnisotropy: number): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(this.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  }

  /** Gentle colour variation so big lawns and fields aren't flat. */
  private speckle(): void {
    const rand = seededRandom(7);
    const { ctx } = this;
    const area = this.canvas.width * this.canvas.height;
    for (let i = 0; i < area / 900; i++) {
      const x = rand() * this.canvas.width, y = rand() * this.canvas.height;
      const r = (4 + rand() * 14) * this.scale;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(120, 160, 90, 0.10)' : 'rgba(200, 210, 140, 0.10)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private tracePolygon(ctx: CanvasRenderingContext2D, scale: number, p: FlatPoints, dx = 0, dz = 0): void {
    const { minX, minZ } = this.terrain;
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      const x = (p[i] + dx - minX) * scale, y = (p[i + 1] + dz - minZ) * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private fillPolygon(ctx: CanvasRenderingContext2D, scale: number, p: FlatPoints, colour: string, outline = 0): void {
    this.tracePolygon(ctx, scale, p);
    ctx.fillStyle = colour;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = outline * scale;
      ctx.stroke();
    }
  }

  private strokeLine(ctx: CanvasRenderingContext2D, scale: number, p: FlatPoints, width: number, colour: string, closed = false): void {
    const { minX, minZ } = this.terrain;
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      const x = (p[i] - minX) * scale, y = (p[i + 1] - minZ) * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (closed) ctx.closePath();
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(width * scale, 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
