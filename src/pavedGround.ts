import * as THREE from 'three';

/** Size of the squares the ground is marked out in (m), and how far past a surface's edge still counts as it. */
const CELL = 0.5;
const MARGIN = 0.2;

/** Triangles marked between looks at the clock. */
const BATCH = 500;

/**
 * Where the ground has something laid over it (streets, sidewalks, driveways, sports fields), so no
 * grass grows through. There are over a million triangles of it, so they're marked a little at a
 * time (`work`) once the map is showing, and don't hold it up.
 */
export class PavedGround {
  /** Goes up each time something more is laid. */
  version = 0;
  private readonly cols: number;
  private readonly rows: number;
  /** One bit per square. */
  private readonly bits: Uint8Array;
  private readonly waiting: THREE.Mesh[] = [];
  /** How far through the first of them the marking is, in corners. */
  private next = 0;

  constructor(private readonly bounds: { minX: number; minZ: number; maxX: number; maxZ: number }) {
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / CELL);
    this.rows = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
    this.bits = new Uint8Array(Math.ceil((this.cols * this.rows) / 8));
  }

  /** Adds the surfaces in `laid` to those to be marked. */
  lay(laid: THREE.Object3D): void {
    laid.updateMatrixWorld(true);
    laid.traverse((object) => {
      if (object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh)) this.waiting.push(object);
    });
    this.version++;
  }

  /** Marks surfaces for about `ms` milliseconds. Returns whether everything laid so far is marked. */
  work(ms: number): boolean {
    const until = performance.now() + ms;
    while (this.waiting.length) {
      const { geometry, matrixWorld: { elements: m } } = this.waiting[0];
      const { index, attributes: { position } } = geometry as THREE.BufferGeometry;
      const x = (i: number) => m[0] * position.getX(i) + m[4] * position.getY(i) + m[8] * position.getZ(i) + m[12];
      const z = (i: number) => m[2] * position.getX(i) + m[6] * position.getY(i) + m[10] * position.getZ(i) + m[14];
      const end = index?.count ?? position.count, stop = Math.min(end, this.next + BATCH * 3);
      for (let i = this.next; i + 2 < stop; i += 3) {
        const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
        this.markTriangle(x(a), z(a), x(b), z(b), x(c), z(c));
      }
      this.next = stop;
      if (stop >= end) {
        this.waiting.shift();
        this.next = 0;
      }
      if (performance.now() >= until) break;
    }
    return !this.waiting.length;
  }

  covers(x: number, z: number): boolean {
    const c = Math.floor((x - this.bounds.minX) / CELL), r = Math.floor((z - this.bounds.minZ) / CELL);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return true;
    const i = r * this.cols + c;
    return (this.bits[i >> 3] & (1 << (i & 7))) !== 0;
  }

  /** Marks a strip `half` metres either side of a line at once (raise `version` after the last). */
  markStrip(ax: number, az: number, bx: number, bz: number, half: number): void {
    const length = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / length) * half, nz = ((bx - ax) / length) * half;
    this.markTriangle(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz);
    this.markTriangle(ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz);
  }

  /** Whether everything laid so far is marked. */
  get done(): boolean { return this.waiting.length === 0; }

  /** Marks the squares whose middle is inside the triangle seen from above, or within the margin of its sides. */
  private markTriangle(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): void {
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < 1e-4) return; // upright, like a curb's face
    const turn = Math.sign(area), { minX, minZ } = this.bounds;
    const left = Math.min(ax, bx, cx) - MARGIN, right = Math.max(ax, bx, cx) + MARGIN;
    const r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - MARGIN - minZ) / CELL - 0.5)), r1 = Math.min(this.rows - 1, Math.floor((Math.max(az, bz, cz) + MARGIN - minZ) / CELL - 0.5));
    for (let r = r0; r <= r1; r++) {
      // How far this row runs inside all three sides.
      const z = minZ + (r + 0.5) * CELL;
      let from = left, to = right;
      for (let side = 0; side < 3; side++) {
        const px = side === 0 ? ax : side === 1 ? bx : cx, pz = side === 0 ? az : side === 1 ? bz : cz;
        const ex = (side === 0 ? bx : side === 1 ? cx : ax) - px, ez = (side === 0 ? bz : side === 1 ? cz : az) - pz;
        // Inside is where turn * (ex * (z - pz) - ez * (x - px)) is at least minus the margin.
        const room = turn * ex * (z - pz) + MARGIN * Math.sqrt(ex * ex + ez * ez), slope = turn * ez;
        if (Math.abs(slope) < 1e-9) { if (room < 0) to = -Infinity; }
        else if (slope > 0) to = Math.min(to, px + room / slope);
        else from = Math.max(from, px + room / slope);
      }
      const c0 = Math.max(0, Math.ceil((from - minX) / CELL - 0.5)), c1 = Math.min(this.cols - 1, Math.floor((to - minX) / CELL - 0.5));
      for (let i = r * this.cols + c0, end = r * this.cols + c1; i <= end; i++) this.bits[i >> 3] |= 1 << (i & 7);
    }
  }
}
