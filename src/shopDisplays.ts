import { seededRandom } from './random';

/**
 * What's painted behind the glass of a downtown shop (see `shopWindows.ts`): a warm room, a deep
 * sill and the shop's own things on it. Everything's drawn here in code, in metres, with y up from
 * the foot of the glass. Nothing has words on it, and nothing copies a real photo.
 */

export type DisplayKind = 'flowers' | 'glasses' | 'coffee' | 'pups' | 'dresses' | 'bar' | 'sushi' | 'thrift' | 'produce' | 'salon' | 'dining'
  | 'bicycles' | 'printing' | 'furnishings' | 'trophies' | 'books' | 'jewels' | 'plain';

/** The part of a canvas that drawing needs. */
type Pen = CanvasRenderingContext2D;
type Random = () => number;

/** One window being painted: its size (metres), where its sill is, and its own luck. */
interface Scene { pen: Pen; wide: number; high: number; sill: number; random: Random }

const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)];

// --- Brushes ---

/** Fills a shape, with a darker line round it. */
function fill(pen: Pen, colour: string, path: () => void, line = 0.014): void {
  pen.beginPath();
  path();
  pen.fillStyle = colour;
  pen.fill();
  if (!line) return;
  pen.strokeStyle = 'rgba(45, 24, 14, 0.5)';
  pen.lineWidth = line;
  pen.stroke();
}

function line(pen: Pen, colour: string, width: number, points: readonly (readonly [number, number])[]): void {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke();
}

const box = (pen: Pen, colour: string, x: number, y: number, w: number, h: number, edge?: number) => fill(pen, colour, () => pen.rect(x, y, w, h), edge);
const ball = (pen: Pen, colour: string, x: number, y: number, r: number, edge?: number) => fill(pen, colour, () => pen.arc(x, y, r, 0, 7), edge);
const oval = (pen: Pen, colour: string, x: number, y: number, rx: number, ry: number, edge?: number) => fill(pen, colour, () => pen.ellipse(x, y, rx, ry, 0, 0, 7), edge);
const shape = (pen: Pen, colour: string, points: readonly (readonly [number, number])[], edge?: number) => fill(pen, colour, () => { points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); }, edge);

/** A soft pool of light. */
function glow(pen: Pen, x: number, y: number, r: number, strength: number, colour = '255, 214, 140'): void {
  const light = pen.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgba(${colour}, ${strength})`);
  light.addColorStop(1, `rgba(${colour}, 0)`);
  pen.fillStyle = light;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
}

// --- Things ---

function lampOver(pen: Pen, x: number, top: number, drop: number, shade: string): void {
  line(pen, '#2b1a12', 0.02, [[x, top], [x, top - drop]]);
  glow(pen, x, top - drop - 0.16, 0.75, 0.55);
  shape(pen, shade, [[x - 0.07, top - drop], [x + 0.07, top - drop], [x + 0.2, top - drop - 0.17], [x - 0.2, top - drop - 0.17]]);
  ball(pen, '#fff3c9', x, top - drop - 0.19, 0.05, 0);
}

const PETALS = ['#e84a5f', '#f6b93b', '#f7d6e0', '#c86bd1', '#ff8c5a', '#fff4e0', '#d7263d'] as const;

/** A bunch of flowers, its stems coming together at (x, y). */
function bunch({ pen, random }: Scene, x: number, y: number, size: number): void {
  const colour = pick(random, PETALS), other = pick(random, PETALS);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.9, reach = size * (0.75 + random() * 0.3);
    line(pen, '#3f7d3a', 0.02, [[x, y], [x + Math.sin(a) * reach * 0.75, y + Math.cos(a) * reach]]);
  }
  for (let i = 0; i < 13; i++) {
    const a = (random() - 0.5) * 2, reach = size * (0.62 + random() * 0.5), px = x + Math.sin(a) * reach * 0.8, py = y + Math.cos(a) * reach;
    oval(pen, '#4f9a45', px + 0.05, py - 0.05, 0.07, 0.035, 0);
    ball(pen, i % 3 ? colour : other, px, py, 0.055 + random() * 0.03, 0.01);
    ball(pen, 'rgba(255, 245, 205, 0.75)', px, py, 0.018, 0);
  }
}

function pot({ pen, random }: Scene, x: number, y: number, size: number, colour: string): void {
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.5, reach = size * (0.7 + random() * 0.5);
    pen.save();
    pen.translate(x + Math.sin(a) * reach * 0.5, y + size * 0.42 + Math.cos(a) * reach * 0.5);
    pen.rotate(-a);
    oval(pen, i % 2 ? '#4d9346' : '#35723c', 0, 0, size * 0.1, reach * 0.48, 0.01);
    pen.restore();
  }
  shape(pen, colour, [[x - size * 0.27, y + size * 0.45], [x + size * 0.27, y + size * 0.45], [x + size * 0.2, y], [x - size * 0.2, y]]);
  box(pen, colour, x - size * 0.3, y + size * 0.4, size * 0.6, size * 0.1);
}

function bottle(pen: Pen, x: number, y: number, h: number, colour: string, label: string): void {
  const w = h * 0.27;
  shape(pen, colour, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h * 0.58], [x + w * 0.18, y + h * 0.74], [x + w * 0.18, y + h], [x - w * 0.18, y + h], [x - w * 0.18, y + h * 0.74], [x - w / 2, y + h * 0.58]], 0.01);
  box(pen, label, x - w / 2, y + h * 0.18, w, h * 0.26, 0);
  box(pen, 'rgba(255, 255, 255, 0.4)', x - w * 0.34, y + h * 0.1, w * 0.13, h * 0.5, 0);
}

function cup(pen: Pen, x: number, y: number, size: number, colour: string): void {
  pen.beginPath();
  pen.arc(x + size * 0.5, y + size * 0.42, size * 0.2, 0, 7);
  pen.strokeStyle = colour;
  pen.lineWidth = size * 0.1;
  pen.stroke();
  shape(pen, colour, [[x - size * 0.5, y + size * 0.75], [x + size * 0.5, y + size * 0.75], [x + size * 0.34, y], [x - size * 0.34, y]]);
  oval(pen, '#5b3420', x, y + size * 0.75, size * 0.5, size * 0.1);
  oval(pen, colour, x, y, size * 0.72, size * 0.07);
}

function cone(pen: Pen, x: number, y: number, size: number, scoops: readonly string[]): void {
  shape(pen, '#d99a4e', [[x, y], [x + size * 0.27, y + size * 0.75], [x - size * 0.27, y + size * 0.75]]);
  for (let i = 1; i < 3; i++) line(pen, 'rgba(120, 70, 25, 0.5)', 0.012, [[x - size * 0.09 * i, y + size * 0.28 * i], [x + size * 0.2, y + size * (0.45 + i * 0.12)]]);
  scoops.forEach((colour, i) => ball(pen, colour, x, y + size * (0.9 + i * 0.36), size * (0.31 - i * 0.03)));
}

/** A glass stand with something baked on it. */
function cakes({ pen, random }: Scene, x: number, y: number, size: number): void {
  box(pen, '#e9e2d3', x - size * 0.05, y, size * 0.1, size * 0.3);
  oval(pen, '#f6f1e4', x, y + size * 0.32, size * 0.62, size * 0.07);
  for (const i of [-1, 0, 1]) {
    const colour = pick(random, ['#d98c3f', '#b5652b', '#f0c070', '#8b4a2b', '#f2b6c6']);
    oval(pen, colour, x + i * size * 0.36, y + size * 0.47, size * 0.18, size * 0.14);
    oval(pen, 'rgba(255, 240, 205, 0.5)', x + i * size * 0.36 - size * 0.04, y + size * 0.52, size * 0.08, size * 0.04, 0);
  }
}

function dressForm(pen: Pen, x: number, y: number, h: number, colour: string, trim: string): void {
  line(pen, '#6b4a2f', 0.035, [[x, y], [x, y + h * 0.4]]);
  line(pen, '#6b4a2f', 0.03, [[x - h * 0.1, y + 0.02], [x + h * 0.1, y + 0.02]]);
  box(pen, '#e8cfae', x - h * 0.03, y + h * 0.88, h * 0.06, h * 0.1);
  fill(pen, colour, () => {
    pen.moveTo(x - h * 0.1, y + h * 0.9);
    pen.quadraticCurveTo(x, y + h * 0.82, x + h * 0.1, y + h * 0.9);
    pen.lineTo(x + h * 0.14, y + h * 0.74);
    pen.quadraticCurveTo(x + h * 0.07, y + h * 0.62, x + h * 0.08, y + h * 0.56);
    pen.quadraticCurveTo(x + h * 0.17, y + h * 0.35, x + h * 0.23, y + h * 0.14);
    pen.quadraticCurveTo(x, y + h * 0.08, x - h * 0.23, y + h * 0.14);
    pen.quadraticCurveTo(x - h * 0.17, y + h * 0.35, x - h * 0.08, y + h * 0.56);
    pen.quadraticCurveTo(x - h * 0.07, y + h * 0.62, x - h * 0.14, y + h * 0.74);
    pen.closePath();
  });
  box(pen, trim, x - h * 0.085, y + h * 0.55, h * 0.17, h * 0.035, 0);
  for (const i of [-1, 0, 1]) line(pen, 'rgba(60, 20, 30, 0.25)', 0.018, [[x + i * h * 0.05, y + h * 0.5], [x + i * h * 0.13, y + h * 0.16]]);
}

function tableLamp(pen: Pen, x: number, y: number, h: number, base: string, shade: string): void {
  glow(pen, x, y + h * 0.75, h * 0.95, 0.5);
  oval(pen, base, x, y + h * 0.25, h * 0.14, h * 0.24);
  line(pen, '#4b3423', 0.025, [[x, y + h * 0.48], [x, y + h * 0.6]]);
  shape(pen, shade, [[x - h * 0.16, y + h], [x + h * 0.16, y + h], [x + h * 0.3, y + h * 0.58], [x - h * 0.3, y + h * 0.58]]);
}

/** A bicycle from the side, `long` from wheel to wheel. */
function bicycle(pen: Pen, x: number, y: number, long: number, colour: string): void {
  const r = long * 0.32, a = [x - long / 2, y + r] as const, b = [x + long / 2, y + r] as const, crank = [x - long * 0.06, y + r * 0.9] as const;
  const seat = [x - long * 0.19, y + r * 2.25] as const, head = [x + long * 0.33, y + r * 2.2] as const;
  for (const [wx, wy] of [a, b]) {
    for (let i = 0; i < 8; i++) line(pen, 'rgba(235, 230, 215, 0.55)', 0.008, [[wx - Math.cos(i * 0.39) * r, wy - Math.sin(i * 0.39) * r], [wx + Math.cos(i * 0.39) * r, wy + Math.sin(i * 0.39) * r]]);
    pen.beginPath();
    pen.arc(wx, wy, r, 0, 7);
    pen.strokeStyle = '#1f1a18';
    pen.lineWidth = long * 0.036;
    pen.stroke();
    ball(pen, '#c9c4b8', wx, wy, long * 0.025);
  }
  line(pen, colour, long * 0.034, [a, crank, [seat[0] + long * 0.035, seat[1] - r * 0.3], a]);
  line(pen, colour, long * 0.034, [crank, [head[0], head[1] - r * 0.25], [seat[0] + long * 0.035, seat[1] - r * 0.3]]);
  line(pen, colour, long * 0.034, [[head[0], head[1]], b]);
  line(pen, '#2a211c', long * 0.03, [[seat[0] - long * 0.07, seat[1]], [seat[0] + long * 0.09, seat[1] + 0.005]]);
  line(pen, '#2a211c', long * 0.024, [[head[0], head[1]], [head[0] + long * 0.02, head[1] + r * 0.22], [head[0] + long * 0.11, head[1] + r * 0.2], [head[0] + long * 0.13, head[1]]]);
  ball(pen, '#8c8578', crank[0], crank[1], long * 0.05);
  line(pen, '#2a211c', long * 0.02, [[crank[0] - long * 0.05, crank[1] + r * 0.3], [crank[0] + long * 0.05, crank[1] - r * 0.3]]);
}

const SPINES = ['#a8322d', '#2f5d8a', '#d9a441', '#3f7a4f', '#6b4a7d', '#c9683a', '#e5d8b8', '#27405c'] as const;

/** A row of books standing on a shelf. */
function books({ pen, random }: Scene, x: number, y: number, wide: number, high: number): void {
  for (let at = x; at < x + wide - 0.05;) {
    const w = 0.045 + random() * 0.05, h = high * (0.68 + random() * 0.3), colour = pick(random, SPINES);
    if (random() > 0.07) {
      box(pen, colour, at, y, Math.min(w, x + wide - at), h, 0.008);
      box(pen, 'rgba(255, 235, 180, 0.65)', at + w * 0.2, y + h * 0.74, w * 0.6, h * 0.06, 0);
    }
    at += w + 0.004;
  }
}

function trophy(pen: Pen, x: number, y: number, h: number, colour: string): void {
  box(pen, '#4a2c1a', x - h * 0.17, y, h * 0.34, h * 0.2);
  box(pen, '#d9b45c', x - h * 0.09, y + h * 0.05, h * 0.18, h * 0.09, 0);
  box(pen, colour, x - h * 0.035, y + h * 0.2, h * 0.07, h * 0.24);
  for (const side of [-1, 1]) { pen.beginPath(); pen.arc(x + side * h * 0.2, y + h * 0.78, h * 0.11, 0, 7); pen.strokeStyle = colour; pen.lineWidth = h * 0.035; pen.stroke(); }
  fill(pen, colour, () => { pen.moveTo(x - h * 0.22, y + h); pen.lineTo(x + h * 0.22, y + h); pen.quadraticCurveTo(x + h * 0.2, y + h * 0.5, x, y + h * 0.42); pen.quadraticCurveTo(x - h * 0.2, y + h * 0.5, x - h * 0.22, y + h); });
  line(pen, 'rgba(255, 255, 255, 0.65)', h * 0.035, [[x - h * 0.12, y + h * 0.92], [x - h * 0.08, y + h * 0.62]]);
}

function armchair(pen: Pen, x: number, y: number, size: number, colour: string, cushion: string): void {
  for (const side of [-1, 1]) box(pen, '#5a3a22', x + side * size * 0.38 - 0.03, y, 0.06, size * 0.12);
  fill(pen, colour, () => pen.roundRect(x - size * 0.4, y + size * 0.3, size * 0.8, size * 0.75, size * 0.2));
  fill(pen, colour, () => pen.roundRect(x - size * 0.36, y + size * 0.1, size * 0.72, size * 0.34, size * 0.06));
  for (const side of [-1, 1]) fill(pen, colour, () => pen.roundRect(x + side * size * 0.44 - size * 0.1, y + size * 0.1, size * 0.2, size * 0.52, size * 0.09));
  pen.save();
  pen.translate(x, y + size * 0.6);
  pen.rotate(0.5);
  box(pen, cushion, -size * 0.15, -size * 0.15, size * 0.3, size * 0.3);
  pen.restore();
}

function rug(pen: Pen, x: number, y: number, h: number, colour: string, stripe: string): void {
  box(pen, colour, x - 0.09, y, 0.18, h);
  for (const at of [0.12, 0.3, 0.7, 0.88]) box(pen, stripe, x - 0.09, y + h * at, 0.18, h * 0.05, 0);
  oval(pen, stripe, x, y + h, 0.09, 0.035);
  oval(pen, colour, x, y + h, 0.045, 0.018);
}

/** A table for two, with a candle. */
function table(pen: Pen, x: number, y: number, size: number, cloth: string): void {
  for (const side of [-1, 1]) {
    fill(pen, '#6b3d22', () => pen.roundRect(x + side * size * 0.68 - size * 0.13, y + size * 0.3, size * 0.26, size * 0.75, size * 0.08));
    box(pen, '#4f2c18', x + side * size * 0.68 - size * 0.15, y + size * 0.34, size * 0.3, size * 0.08);
  }
  shape(pen, cloth, [[x - size * 0.5, y + size * 0.62], [x + size * 0.5, y + size * 0.62], [x + size * 0.56, y + size * 0.05], [x - size * 0.56, y + size * 0.05]]);
  for (const i of [-0.3, 0, 0.3]) line(pen, 'rgba(70, 35, 25, 0.22)', 0.02, [[x + i * size, y + size * 0.6], [x + i * size * 1.15, y + size * 0.08]]);
  oval(pen, '#fbf3e2', x, y + size * 0.63, size * 0.5, size * 0.06);
  glow(pen, x, y + size * 0.95, size * 0.75, 0.6);
  box(pen, '#fff6df', x - size * 0.035, y + size * 0.64, size * 0.07, size * 0.2, 0.008);
  oval(pen, '#ffb52e', x, y + size * 0.91, size * 0.03, size * 0.06, 0);
  for (const side of [-1, 1]) {
    line(pen, 'rgba(255, 255, 255, 0.85)', 0.014, [[x + side * size * 0.28, y + size * 0.64], [x + side * size * 0.28, y + size * 0.77]]);
    oval(pen, 'rgba(170, 32, 52, 0.85)', x + side * size * 0.28, y + size * 0.84, size * 0.06, size * 0.08, 0.01);
  }
}

function pup(pen: Pen, x: number, y: number, size: number, coat: string, ear: string): void {
  oval(pen, coat, x, y + size * 0.32, size * 0.27, size * 0.34);
  for (const side of [-1, 1]) oval(pen, coat, x + side * size * 0.16, y + size * 0.05, size * 0.11, size * 0.07);
  ball(pen, coat, x, y + size * 0.78, size * 0.25);
  for (const side of [-1, 1]) {
    oval(pen, ear, x + side * size * 0.25, y + size * 0.74, size * 0.08, size * 0.18);
    ball(pen, '#20140f', x + side * size * 0.09, y + size * 0.82, size * 0.032, 0);
  }
  oval(pen, '#fff3e0', x, y + size * 0.69, size * 0.12, size * 0.09, 0.008);
  oval(pen, '#20140f', x, y + size * 0.73, size * 0.05, size * 0.034, 0);
  box(pen, '#c2283a', x - size * 0.17, y + size * 0.52, size * 0.34, size * 0.06, 0.008);
  ball(pen, '#f0c04a', x, y + size * 0.5, size * 0.045, 0.008);
}

const FRUIT = ['#d2342f', '#f09a2c', '#7fb23c', '#f3cf45', '#8b3fa0', '#e76a3c'] as const;

function crate({ pen, random }: Scene, x: number, y: number, wide: number): void {
  const colour = pick(random, FRUIT);
  for (let row = 2; row >= 0; row--) for (let i = 0; i < 6 - row; i++) ball(pen, colour, x + (i - (5 - row) / 2) * wide * 0.16, y + wide * (0.36 + row * 0.1), wide * 0.1, 0.01);
  for (const at of [0, 0.2]) box(pen, at ? '#d3a15f' : '#c18d4c', x - wide / 2, y + wide * at, wide, wide * 0.16);
}

// --- Rooms ---

/** Things spaced evenly along the sill: calls `put` with the middle of each place. */
function along({ wide, random }: Scene, each: number, put: (x: number, i: number) => void): void {
  const count = Math.max(1, Math.floor((wide - 0.15) / each)), gap = wide / count;
  for (let i = 0; i < count; i++) put(gap * (i + 0.5) + (random() - 0.5) * (gap - each) * 0.5, i);
}

/** Shelves on the back wall, from just over the sill up. */
function shelves({ pen, wide, high, sill }: Scene, count: number, put: (y: number, i: number) => void, room = high - sill - 0.45): void {
  for (let i = 0; i < count; i++) {
    const y = sill + 0.12 + (room / count) * i;
    box(pen, '#4b2d1a', 0.08, y - 0.05, wide - 0.16, 0.05, 0);
    put(y, i);
  }
}

const DRAW: Record<DisplayKind, (scene: Scene) => void> = {
  flowers(s) {
    const { pen, sill, high } = s;
    along(s, 0.62, (x, i) => { const y = sill + (i % 2 ? 0.42 : 0); if (i % 2) box(pen, '#a9713d', x - 0.27, sill, 0.54, 0.42); shape(pen, i % 3 ? '#9fb4b8' : '#e9e0cc', [[x - 0.17, y + 0.34], [x + 0.17, y + 0.34], [x + 0.12, y], [x - 0.12, y]]); bunch(s, x, y + 0.3, 0.5); });
    along(s, 1.25, (x) => { line(pen, '#5d4630', 0.015, [[x, high], [x, high - 0.3]]); pot(s, x, high - 0.68, 0.4, '#c77b4a'); });
  },
  glasses(s) {
    const { pen, wide } = s;
    shelves(s, 3, (y, row) => along(s, 0.5, (x, i) => {
      const frame = pick(s.random, ['#2a1c18', '#a8322d', '#2f5d8a', '#c98b3a', '#3c6b52']);
      oval(pen, '#f1e6d2', x, y + 0.05, 0.17, 0.05);
      for (const side of [-1, 1]) { pen.beginPath(); pen.ellipse(x + side * 0.095, y + 0.18, 0.08, (row + i) % 2 ? 0.055 : 0.075, 0, 0, 7); pen.fillStyle = 'rgba(205, 235, 240, 0.7)'; pen.fill(); pen.strokeStyle = frame; pen.lineWidth = 0.026; pen.stroke(); }
      line(pen, frame, 0.022, [[x - 0.02, y + 0.19], [x + 0.02, y + 0.19]]);
    }));
    glow(pen, wide / 2, s.high * 0.55, wide * 0.5, 0.25, '255, 244, 220');
  },
  coffee(s) {
    const { pen, high, sill, wide } = s;
    along(s, 1.3, (x) => lampOver(pen, x, high, 0.32, '#b23a2e'));
    along(s, 0.6, (x, i) => {
      if (i % 3 === 0) cup(pen, x, sill + 0.03, 0.36, pick(s.random, ['#f4ead6', '#c94b3b', '#4f8f8b']));
      else if (i % 3 === 1) cone(pen, x, sill + 0.02, 0.52, [pick(s.random, ['#f6b6c4', '#8a5234', '#bfe0b4']), '#fff2d8']);
      else cakes(s, x, sill, 0.5);
    });
    box(pen, '#3a241a', wide * 0.14, sill + 0.95, wide * 0.72, 0.045, 0);
    for (let x = wide * 0.2; x < wide * 0.84; x += 0.2) cup(pen, x, sill + 1, 0.12, '#f0e3cb');
  },
  pups(s) {
    const { pen, high, sill } = s;
    along(s, 1.3, (x) => lampOver(pen, x, high, 0.32, '#3f7f86'));
    along(s, 0.72, (x, i) => { if (i % 2) cup(pen, x, sill + 0.03, 0.36, '#f4ead6'); else pup(pen, x, sill, 0.72, pick(s.random, ['#d8a35f', '#f0e0c4', '#7d5236']), '#5f3a24'); });
  },
  dresses(s) {
    const { pen, high, sill, random } = s, tall = Math.min(1.85, high - 0.35 - sill * 0.6);
    along(s, 0.95, (x) => { glow(pen, x, high * 0.62, 0.85, 0.3, '255, 226, 200'); dressForm(pen, x, sill * 0.6, tall, pick(random, ['#c8374a', '#3f6f8f', '#e9a5b8', '#f1e3cf', '#5c8a5a', '#2d2436']), '#f2d48a'); });
  },
  bar(s) {
    const { pen, high, random, wide } = s;
    shelves(s, 2, (y) => { glow(pen, wide / 2, y + 0.3, wide * 0.55, 0.4); for (let x = 0.2; x < wide - 0.15; x += 0.17 + random() * 0.05) bottle(pen, x, y, 0.38 + random() * 0.15, pick(random, ['#4f7a3a', '#a65a1e', '#7c2f2a', '#c9d8d2', '#d39a3a', '#2f5d5a']), pick(random, ['#f1e3c2', '#c2392f', '#e5c15a'])); });
    along(s, 1.4, (x) => lampOver(pen, x, high, 0.22, '#2f5a45'));
  },
  sushi(s) {
    const { pen, sill, high, wide } = s;
    for (let x = 0; x < wide; x += 0.5) { shape(pen, (x * 2) % 2 ? '#a92b30' : '#c43a3a', [[x + 0.02, high], [x + 0.48, high], [x + 0.47, high - 0.52], [x + 0.03, high - 0.5]]); ball(pen, '#fbf1de', x + 0.25, high - 0.26, 0.1, 0); }
    along(s, 0.85, (x, i) => {
      box(pen, '#c9904f', x - 0.36, sill + 0.06, 0.72, 0.06);
      for (const side of [-1, 1]) box(pen, '#9c6a35', x + side * 0.24 - 0.04, sill, 0.08, 0.07);
      for (const at of [-0.24, 0, 0.24]) {
        if (i % 2) { fill(pen, '#22301f', () => pen.roundRect(x + at - 0.09, sill + 0.12, 0.18, 0.16, 0.03)); oval(pen, '#fffaf0', x + at, sill + 0.28, 0.09, 0.03); ball(pen, '#f0813f', x + at, sill + 0.285, 0.03, 0); }
        else { fill(pen, '#fffaf0', () => pen.roundRect(x + at - 0.1, sill + 0.12, 0.2, 0.09, 0.04)); fill(pen, at ? '#f0813f' : '#d8344a', () => pen.roundRect(x + at - 0.11, sill + 0.18, 0.22, 0.08, 0.035)); }
      }
    });
  },
  thrift(s) {
    const { pen, sill, high, random } = s, first = Math.floor(random() * 4);
    along(s, 0.95, (x, n) => {
      const i = first + n;
      if (i % 4 === 0) tableLamp(pen, x, sill, 0.95, '#3f8a86', '#e8b04a');
      else if (i % 4 === 1) dressForm(pen, x, sill * 0.6, 1.5, pick(random, ['#d9793a', '#5a7f4a']), '#f3e3b8');
      else if (i % 4 === 2) { box(pen, '#8a5430', x - 0.32, sill, 0.64, 0.5); box(pen, '#a7c3bd', x - 0.25, sill + 0.09, 0.38, 0.32); for (const y of [0.15, 0.3]) ball(pen, '#e6cf9a', x + 0.23, sill + y, 0.035); line(pen, '#3a2a20', 0.016, [[x - 0.18, sill + 0.85], [x, sill + 0.5], [x + 0.2, sill + 0.88]]); }
      else { armchair(pen, x, sill * 0.7, 0.8, '#8c4a5d', '#e6c35a'); }
    });
    along(s, 0.9, (x) => { ball(pen, '#1e1a1c', x, high - 0.36, 0.2); ball(pen, pick(random, ['#d8433a', '#e9b341', '#4a8fb0']), x, high - 0.36, 0.07, 0); });
  },
  produce(s) {
    const { pen, high, sill } = s;
    along(s, 1.3, (x) => lampOver(pen, x, high, 0.3, '#4b7a43'));
    along(s, 0.72, (x) => crate(s, x, sill, 0.6));
    shelves({ ...s, sill: sill + 0.75 }, 1, (y) => along(s, 0.24, (x) => { fill(pen, pick(s.random, ['#c2452f', '#e0a33a', '#7a9a3f', '#8a4f7a']), () => pen.roundRect(x - 0.075, y, 0.15, 0.22, 0.03)); box(pen, '#d8cba8', x - 0.07, y + 0.21, 0.14, 0.045); }));
  },
  salon(s) {
    const { pen, sill, high } = s;
    along(s, 1.3, (x, i) => {
      glow(pen, x, sill + 1.1, 0.8, 0.45, '255, 236, 210');
      oval(pen, '#d9a24a', x, sill + 1.1, 0.4, 0.55);
      oval(pen, '#cfe4e2', x, sill + 1.1, 0.33, 0.48);
      line(pen, 'rgba(255, 255, 255, 0.8)', 0.05, [[x - 0.17, sill + 1.1], [x + 0.06, sill + 1.4]]);
      pot(s, x + (i % 2 ? -0.5 : 0.5), sill, 0.42, '#f0e6d6');
      for (const [at, colour] of [[-0.22, '#d98aa6'], [-0.06, '#8fc0b5'], [0.1, '#f0e1b8']] as const) bottle(pen, x + at, sill, 0.3, colour, '#fff8ec');
    });
    line(pen, '#f6ead2', 0.03, [[0, high - 0.16], [s.wide, high - 0.16]]);
  },
  dining(s) {
    const { pen, high, sill, random } = s;
    along(s, 1.5, (x) => { lampOver(pen, x, high, 0.34, pick(random, ['#c8702c', '#a8323a', '#c9992f'])); table(pen, x, sill * 0.7, 0.86, pick(random, ['#b3353a', '#f3e6cc', '#d98e36'])); });
  },
  bicycles(s) {
    const { pen, sill, high, wide, random } = s, colours = ['#d23b30', '#2f7fae', '#4d9a57', '#f0b53a'];
    along(s, Math.min(1.9, wide - 0.15), (x, i) => bicycle(pen, x, sill * 0.55, Math.min(1.5, wide * 0.55), colours[(i + Math.floor(random() * 2)) % 4]));
    along(s, 0.8, (x, i) => { if (i % 2) { pen.beginPath(); pen.arc(x, high - 0.42, 0.27, 0, 7); pen.strokeStyle = '#1f1a18'; pen.lineWidth = 0.05; pen.stroke(); for (let k = 0; k < 6; k++) line(pen, 'rgba(235, 230, 215, 0.6)', 0.008, [[x - Math.cos(k * 0.52) * 0.27, high - 0.42 - Math.sin(k * 0.52) * 0.27], [x + Math.cos(k * 0.52) * 0.27, high - 0.42 + Math.sin(k * 0.52) * 0.27]]); } else { fill(pen, colours[(i + 2) % 4], () => { pen.ellipse(x, high - 0.47, 0.22, 0.17, 0, 0, Math.PI); pen.closePath(); }); for (const at of [-0.1, 0, 0.1]) line(pen, 'rgba(30, 20, 15, 0.6)', 0.022, [[x + at * 0.7, high - 0.34], [x + at, high - 0.44]]); } });
  },
  printing(s) {
    const { pen, sill, random } = s;
    along(s, 0.8, (x, i) => {
      const paper = pick(random, ['#fbf4e4', '#f6d35c', '#8fc4d4', '#f2a08c']), y = sill + 0.55;
      box(pen, paper, x - 0.28, y, 0.56, 0.78);
      if (i % 2) { ball(pen, '#d2342f', x, y + 0.48, 0.15, 0); } else { shape(pen, '#2f5d8a', [[x - 0.2, y + 0.3], [x, y + 0.66], [x + 0.2, y + 0.3]], 0); }
      for (let k = 0; k < 3; k++) line(pen, 'rgba(60, 40, 35, 0.55)', 0.022, [[x - 0.18, y + 0.2 - k * 0.055], [x + 0.18 - k * 0.07, y + 0.2 - k * 0.055]]);
      ['#d2342f', '#f0b53a', '#2f7fae', '#fbf4e4', '#4d9a57'].forEach((colour, k) => box(pen, colour, x - 0.25 + (k % 2) * 0.02, sill + k * 0.065, 0.5, 0.06, 0.008));
    });
  },
  furnishings(s) {
    const { pen, sill, wide } = s;
    armchair(pen, wide * 0.38, sill * 0.55, 1.05, '#3f7f86', '#e9a93c');
    tableLamp(pen, wide * 0.72, sill * 0.55 + 0.45, 0.85, '#c9683a', '#f3dfb4');
    box(pen, '#7b4a2a', wide * 0.72 - 0.26, sill * 0.55, 0.52, 0.45);
    ([['#a8322d', '#f0d9a0'], ['#2f5d8a', '#e9e0cc'], ['#6f8f4a', '#f0d9a0']] as const).forEach(([colour, stripe], i) => rug(pen, wide - 0.14 - i * 0.2, sill * 0.55, 1.6 - i * 0.18, colour, stripe));
  },
  trophies(s) {
    const { pen, random } = s;
    shelves(s, 3, (y, row) => along(s, 0.38 + row * 0.03, (x) => { if (random() < 0.28) { shape(pen, '#6a3d22', [[x - 0.12, y + 0.02], [x + 0.12, y + 0.02], [x + 0.14, y + 0.28], [x, y + 0.36], [x - 0.14, y + 0.28]]); ball(pen, '#e6b84a', x, y + 0.2, 0.065); } else trophy(pen, x, y, 0.32 + random() * 0.14, random() < 0.7 ? '#eab83f' : '#cfd3d6'); }));
  },
  books(s) {
    const { pen, sill, wide, high } = s;
    shelves({ ...s, sill: sill + 0.3 }, 3, (y) => books(s, 0.12, y, wide - 0.24, 0.42), high - sill - 0.5);
    along(s, 0.75, (x) => { for (let i = 0; i < 4; i++) box(pen, pick(s.random, SPINES), x - 0.2 + s.random() * 0.05, sill * 0.9 + i * 0.07, 0.38, 0.065, 0.008); });
  },
  jewels(s) {
    const { pen, sill, high, random } = s;
    along(s, 1.3, (x) => lampOver(pen, x, high, 0.24, '#c9a24a'));
    along(s, 0.62, (x) => {
      fill(pen, '#2d3a5c', () => { pen.moveTo(x - 0.22, sill); pen.quadraticCurveTo(x - 0.24, sill + 0.34, x - 0.07, sill + 0.42); pen.lineTo(x - 0.06, sill + 0.58); pen.lineTo(x + 0.06, sill + 0.58); pen.lineTo(x + 0.07, sill + 0.42); pen.quadraticCurveTo(x + 0.24, sill + 0.34, x + 0.22, sill); pen.closePath(); });
      for (let i = -4; i <= 4; i++) ball(pen, '#f6e3a0', x + i * 0.028, sill + 0.22 + i * i * 0.011, 0.016, 0);
      ball(pen, pick(random, ['#d8344a', '#3fa08a', '#8fd0ec']), x, sill + 0.17, 0.035);
    });
  },
  plain(s) {
    const { pen, wide, high, sill, random } = s, drop = high * (0.26 + random() * 0.2), cloth = pick(random, ['#e6d6b4', '#d9c3a0', '#c8cdb2']);
    along(s, 0.8, (x) => { if (random() < 0.8) pot(s, x, sill, 0.45 + random() * 0.2, pick(random, ['#c77b4a', '#e8dcc4', '#5d8a88'])); });
    box(pen, cloth, 0, high - drop, wide, drop, 0);
    for (let y = high - 0.1; y > high - drop; y -= 0.1) line(pen, 'rgba(90, 60, 40, 0.22)', 0.014, [[0, y], [wide, y]]);
    box(pen, '#a8875a', 0, high - drop - 0.03, wide, 0.05, 0);
  },
};

/** Paints one window into a canvas whose units are metres and whose y runs up from the foot of the glass. */
export function paintDisplay(pen: Pen, kind: DisplayKind, wide: number, high: number, seed: number): void {
  const random = seededRandom(seed), sill = 0.22 + Math.max(0, high - 2.3) * 0.25;
  // The room behind, dim at the top.
  const room = pen.createLinearGradient(0, high, 0, 0);
  for (const [at, colour] of [[0, '#2a1d1a'], [0.45, '#553628'], [1, '#7d5230']] as const) room.addColorStop(at, colour);
  pen.fillStyle = room;
  pen.fillRect(0, 0, wide, high);
  glow(pen, wide / 2, high * 0.55, Math.max(wide, high) * 0.62, 0.26);
  // The sill, and the shade its edge throws.
  box(pen, '#a8763f', 0, 0, wide, sill, 0);
  box(pen, '#c99a5c', 0, sill - 0.05, wide, 0.05, 0);
  DRAW[kind]({ pen, wide, high, sill, random });
  // The glass over it all: a little sky in its top, and the same slanting shine as the town's other windows.
  const sky = pen.createLinearGradient(0, high, 0, high * 0.3);
  sky.addColorStop(0, 'rgba(60, 118, 132, 0.45)');
  sky.addColorStop(1, 'rgba(74, 128, 140, 0)');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, wide, high);
  const lean = high * 0.55, from = wide * (0.05 + random() * 0.5);
  for (const [at, width, strength] of [[0, 0.3, 0.13], [0.42, 0.09, 0.16]] as const) {
    shape(pen, `rgba(226, 246, 248, ${strength})`, [[from + at, 0], [from + at + width, 0], [from + at + width + lean, high], [from + at + lean, high]], 0);
  }
}
