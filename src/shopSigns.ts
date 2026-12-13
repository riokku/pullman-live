import * as THREE from 'three';
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { linear, scale, type Painter, type Point, type RGB, type V3 } from './houseKit';
import { LAMP } from './paintedAtlas';
import fontData from './fonts/dejavu-sans-bold.json';

/**
 * Name boards over the code-built shops (decision 0024): a painted board on the shop front above
 * its awning, with the shop's name in raised letters on it. The letters are DejaVu Sans Bold (cut
 * down by `tools/make-sign-font.mjs`), the typeface of the hand-made landmark signs, a little big
 * and a little tipsy, as the storybook style asks (`docs/storybook-style.md`). The letters' faces are
 * lit from inside: they glow warm after dark, like the lamps on the hand-made landmarks.
 */

/** A name to put up on a shop front, and where along the front its shop is (metres from its start). */
export interface SignName { text: string; at: number }

/** One board on a shop front: its middle (metres along the wall), how wide and high, and its lines of letters. */
export interface SignBoard {
  at: number;
  width: number;
  bottom: number;
  top: number;
  lines: string[];
  /** The height of a capital letter (metres). */
  cap: number;
}

/** How tall the capitals are on a shop's sign, and on a big store's (metres). Real ones are about 0.45 m and 0.75 m. */
const CAP = 0.55;
const BIG_CAP = 0.85;
/** The smallest capitals a sign is lettered in (metres): a name that won't fit at this size isn't put up. */
const SMALLEST_CAP = 0.2;
/** Space between the letters and the board's ends (metres). */
const END_PAD = 0.35;
/** How far the board stands out from the wall, and how far the letters stand out from the board (metres). */
const BOARD_OFF = 0.1;
const LETTER_DEPTH = 0.07;
/** A board's height for each metre of capital, and where the base line sits up it. */
const BOARD_PER_CAP = 1.75;
const BASE_PER_CAP = 0.45;
/** Two lines: the gap from one base line to the next, for each metre of capital. */
const LINE_PER_CAP = 1.45;
/** How far a letter may lean, and bob up or down (as a share of the capital's height). */
const LEAN = 0.06;
const BOB = 0.05;

const font = new Font(fontData as unknown as FontData);
/** A capital's height, as a share of the font's size (DejaVu Sans: 729 of 1000). */
const CAP_SHARE = 0.729;

/**
 * Where the boards go on a shop front that runs from `from` to `to` metres along its wall, between
 * heights `bottom` and `top`: one board for each name, over its own shop where several share the
 * front, as wide as its name needs. Names that are the same are put up once.
 */
export function signBoards(names: readonly SignName[], from: number, to: number, bottom: number, top: number, big: boolean): SignBoard[] {
  const seen = new Set<string>();
  const unique = [...names].sort((a, b) => a.at - b.at).filter((name) => {
    const key = name.text.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // No more than one board for every 4 m of front.
  const count = Math.min(unique.length, Math.floor((to - from) / 4));
  if (count < 1) return [];
  const shown = unique.slice(0, count);
  const room = top - bottom;
  const boards: SignBoard[] = [];
  // Each shop's stretch of the front ends halfway to its neighbour's, or the front is shared out evenly.
  const fair = (to - from) / count;
  let edges = [from, ...shown.slice(1).map((name, k) => (shown[k].at + name.at) / 2), to];
  if (edges.some((edge, k) => k > 0 && edge - edges[k - 1] < Math.min(4, fair))) edges = shown.map((_, k) => from + k * fair).concat(to);
  shown.forEach((name, k) => {
    const start = edges[k], end = edges[k + 1];
    const width = end - start - 0.5;
    const tallest = Math.min(count === 1 && big ? BIG_CAP : CAP, room / BOARD_PER_CAP);
    const lines = layOut(name.text.trim(), width - END_PAD * 2, tallest, room);
    if (!lines) return;
    const wide = Math.max(...lines.lines.map((line) => textWidth(line, lines.cap)));
    const boardWidth = Math.min(width, wide + END_PAD * 2);
    const height = lines.cap * (BOARD_PER_CAP + (lines.lines.length - 1) * LINE_PER_CAP);
    // A shop's board stays over its own stretch, as near its shop as it fits.
    const at = Math.min(end - 0.25 - boardWidth / 2, Math.max(start + 0.25 + boardWidth / 2, count === 1 ? (start + end) / 2 : name.at));
    boards.push({ at, width: boardWidth, bottom, top: bottom + height, lines: lines.lines, cap: lines.cap });
  });
  return boards;
}

/**
 * How a name fits in `width` metres: on one line as tall as `tallest` allows, or split onto two
 * lines if one would make the letters too small; null if it can't fit at all.
 */
function layOut(text: string, width: number, tallest: number, room: number): { lines: string[]; cap: number } | null {
  if (width <= 0) return null;
  const one = Math.min(tallest, (tallest * width) / textWidth(text, tallest));
  if (one >= tallest * 0.75 || !text.includes(' ')) return one >= SMALLEST_CAP ? { lines: [text], cap: one } : null;
  // Split at the space nearest the middle.
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index ?? 0);
  const split = spaces.reduce((best, k) => (Math.abs(k - text.length / 2) < Math.abs(best - text.length / 2) ? k : best));
  const lines = [text.slice(0, split), text.slice(split + 1)];
  const highest = room / (BOARD_PER_CAP + LINE_PER_CAP);
  const two = Math.min(tallest, highest, ...lines.map((line) => (tallest * width) / textWidth(line, tallest)));
  // Two lines only if that makes the letters clearly bigger.
  const best = two > one * 1.15 ? { lines, cap: two } : { lines: [text], cap: one };
  return best.cap >= SMALLEST_CAP ? best : null;
}

/** How wide a line of letters is with capitals `cap` metres tall (metres). */
export function textWidth(text: string, cap: number): number {
  const size = cap / CAP_SHARE;
  let width = 0;
  for (const letter of text) width += letterOf(letter).advance * size;
  return width;
}

/** One letter's solid shape, as triangles, for a font size of 1 and a depth of 1; and how far on the next letter starts. */
interface Letter { triangles: Float32Array; advance: number }
const letters = new Map<string, Letter>();

function letterOf(letter: string): Letter {
  const known = letters.get(letter);
  if (known) return known;
  const glyphs = (fontData as unknown as FontData).glyphs as Record<string, { ha: number } | undefined>;
  // Letters the font doesn't have are left as a space.
  const glyph = glyphs[letter] ?? glyphs[' '];
  const advance = (glyph?.ha ?? 300) / (fontData as unknown as FontData).resolution;
  let triangles = new Float32Array(0);
  if (glyphs[letter] && letter.trim()) {
    const shapes = font.generateShapes(letter, 1);
    const solid = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 2 });
    const flat = solid.index ? solid.toNonIndexed() : solid;
    const all = flat.getAttribute('position').array;
    // Leave out its back, which is against the board and never seen.
    const kept: number[] = [];
    for (let k = 0; k < all.length; k += 9) {
      if (all[k + 2] === 0 && all[k + 5] === 0 && all[k + 8] === 0) continue;
      for (let j = 0; j < 9; j++) kept.push(all[k + j]);
    }
    triangles = Float32Array.from(kept);
    solid.dispose();
    flat.dispose();
  }
  const made = { triangles, advance };
  letters.set(letter, made);
  return made;
}

/** The colours of a board, its frame and its letters: a pale board with dark letters, or a dark one with pale letters. */
export interface SignColours { board: RGB; frame: RGB; letters: RGB }

const PALE_BOARDS = ['#f4ecd8', '#efe2c0', '#e9efe2'].map(linear);
const DARK_BOARDS = ['#2f4a3c', '#2e3e56', '#5a2a33', '#3b2f28'].map(linear);
const GOLD_LETTERS = ['#f2dc9a', '#f6efdc'].map(linear);

/** A shop's sign colours, to go with its awning. */
export function signColours(awning: RGB, random: () => number): SignColours {
  if (random() < 0.5) {
    const board = PALE_BOARDS[Math.floor(random() * PALE_BOARDS.length)];
    // The awning's colour, deepened so it reads on the pale board.
    return { board, frame: scale(awning, 0.75), letters: scale(awning, 0.55) };
  }
  const board = DARK_BOARDS[Math.floor(random() * DARK_BOARDS.length)];
  return { board, frame: GOLD_LETTERS[0], letters: GOLD_LETTERS[Math.floor(random() * GOLD_LETTERS.length)] };
}

/**
 * Puts a board up on a wall that starts at `start` and runs along `dir` (`outward` is its outside),
 * and letters it: a framed board with a little ledge along its top, and the name in raised letters.
 */
export function paintSign(mesh: Painter, board: SignBoard, start: Point, dir: Point, outward: Point, colours: SignColours, random: () => number): void {
  const centre: Point = [start[0] + dir[0] * board.at, start[1] + dir[1] * board.at];
  const half = board.width / 2;
  const frame = 0.07;
  mesh.panel(centre, dir, outward, BOARD_OFF - 0.03, half + frame, board.bottom - frame, board.top + frame, colours.frame, 'trim');
  mesh.panel(centre, dir, outward, BOARD_OFF, half, board.bottom, board.top, colours.board, 'trim');
  // The ledge along the top, so the board reads as a solid plank.
  const ledge = (t: number, off: number): V3 => [centre[0] + dir[0] * t + outward[0] * off, board.top + frame, centre[1] + dir[1] * t + outward[1] * off];
  mesh.quad([ledge(-half - frame, 0), ledge(half + frame, 0), ledge(half + frame, BOARD_OFF + 0.03), ledge(-half - frame, BOARD_OFF + 0.03)],
    [colours.frame, colours.frame, colours.frame, colours.frame], 'trim', [[0, 0], [board.width, 0], [board.width, 0.1], [0, 0.1]], [0, 1, 0]);

  const face = colours.letters, side = scale(colours.letters, 0.72);
  const size = board.cap / CAP_SHARE;
  const lines = board.lines;
  lines.forEach((line, row) => {
    const base = board.bottom + board.cap * (BASE_PER_CAP + (lines.length - 1 - row) * LINE_PER_CAP);
    let pen = -textWidth(line, board.cap) / 2;
    for (const letter of line) {
      const shape = letterOf(letter);
      const width = shape.advance * size;
      if (shape.triangles.length > 0) {
        // Each letter leans and bobs a little, about its own middle.
        const lean = (random() - 0.5) * 2 * LEAN, bob = (random() - 0.5) * 2 * BOB * board.cap;
        const cos = Math.cos(lean), sin = Math.sin(lean);
        const middle = pen + width / 2, half = board.cap / 2;
        const place = (k: number): V3 => {
          const lx = shape.triangles[k] * size + pen - middle, ly = shape.triangles[k + 1] * size - half;
          const u = middle + lx * cos - ly * sin, v = base + half + bob + lx * sin + ly * cos;
          const w = BOARD_OFF + 0.005 + shape.triangles[k + 2] * LETTER_DEPTH;
          return [centre[0] + dir[0] * u + outward[0] * w, v, centre[1] + dir[1] * u + outward[1] * w];
        };
        for (let k = 0; k < shape.triangles.length; k += 9) {
          const p = place(k), q = place(k + 3), r = place(k + 6);
          const facing = normalOf(p, q, r);
          // The letter's face (toward the street) is lit from inside, so it glows warm after dark;
          // its sides are painted a shade darker.
          if (facing[0] * outward[0] + facing[2] * outward[1] > 0.9) mesh.marked(p, q, r, [face, face, face], LAMP, facing);
          else mesh.tri(p, q, r, [side, side, side], 'trim', [[0, p[1]], [0.05, q[1]], [0.1, r[1]]], facing);
        }
      }
      pen += width;
    }
  });
}

function normalOf(p: V3, q: V3, r: V3): V3 {
  const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  const n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const size = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / size, n[1] / size, n[2] / size];
}
