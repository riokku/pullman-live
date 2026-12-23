import { seededRandom } from '../random';
import { bothSides, pictureOf, WRAP, type Painting } from './busWrap';

/**
 * The newer buses' paint (decision 0205), after the real white bus Chris photographed: the Palouse
 * in flat bright shapes along its sides, with wheat, sunflowers and clouds, a dark band of windows,
 * and a green hill climbing over the back. It is our own painting, without the city's emblem or
 * its lettering. Drawn in metres like `busWrap.ts`: `s` back from the front, `y` up from the road.
 */

const INK = {
  white: '#fbf8f0', glass: '#252b33', navy: '#223d6b', orange: '#ee8d33', gold: '#e3aa3c', straw: '#f3cd6a', sky: '#9ccbe6', pale: '#d9ecf4',
  pine: '#23614a', green: '#3b8a47', leaf: '#86bd48', red: '#d65a38', brown: '#6d4326',
};

/** Which way the windows' band runs up the sides, and where along them. */
const BAND = { low: 1.55, high: 2.47, from: 0.5, to: 9.5 };

type Ctx = CanvasRenderingContext2D;
type Spots = readonly (readonly [s: number, y: number])[];

/** A smooth line through points, going on from where the pen is. */
function flow(ctx: Ctx, points: Spots): void {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], half = (ax + bx) / 2;
    ctx.bezierCurveTo(half, ay, half, by, bx, by);
  }
}

/** A hill: everything under a line along its top, ploughed in stripes that follow it if `rows` has a colour. */
function hill(ctx: Ctx, top: Spots, colour: string, rows?: string, foot = WRAP.low): void {
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(...top[0]);
    flow(ctx, top);
    ctx.lineTo(top[top.length - 1][0], foot);
    ctx.lineTo(top[0][0], foot);
    ctx.closePath();
  };
  ctx.save();
  trace();
  ctx.fillStyle = colour;
  ctx.fill();
  if (rows) {
    ctx.clip();
    ctx.strokeStyle = rows;
    for (let k = 1; k <= 7; k++) {
      ctx.lineWidth = 0.02 + k * 0.007;
      const lower = top.map(([s, y]): [number, number] => [s, y - k * (0.07 + k * 0.012)]);
      ctx.beginPath();
      ctx.moveTo(...lower[0]);
      flow(ctx, lower);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function cloud(ctx: Ctx, s: number, y: number, size: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const [ds, dy, r] of [[-0.62, 0.02, 0.24], [-0.26, 0.18, 0.33], [0.18, 0.22, 0.36], [0.56, 0.04, 0.27]]) {
    ctx.moveTo(s + (ds + r) * size, y + dy * size);
    ctx.arc(s + ds * size, y + dy * size, r * size, 0, Math.PI * 2);
  }
  ctx.rect(s - 0.62 * size, y - 0.22 * size, 1.18 * size, 0.3 * size);
  ctx.fill();
}

function pine(ctx: Ctx, s: number, y: number, tall: number, colour: string): void {
  ctx.fillStyle = INK.brown;
  ctx.fillRect(s - 0.025, y, 0.05, tall * 0.2);
  ctx.fillStyle = colour;
  for (const [from, to, wide] of [[0.14, 0.58, 0.28], [0.36, 0.8, 0.22], [0.6, 1, 0.15]]) {
    ctx.beginPath();
    ctx.moveTo(s - wide * tall, y + from * tall);
    ctx.lineTo(s + wide * tall, y + from * tall);
    ctx.lineTo(s, y + to * tall);
    ctx.fill();
  }
}

/** An ear of wheat on its stalk: pairs of grains up to one at the tip. */
function wheat(ctx: Ctx, s: number, y: number, tall: number): void {
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 0.035;
  ctx.beginPath(); ctx.moveTo(s, y); ctx.lineTo(s, y + tall); ctx.stroke();
  const grain = (ds: number, at: number, turn: number, colour: string) => {
    ctx.save(); ctx.translate(s + ds, at); ctx.rotate(turn);
    ctx.fillStyle = colour; ctx.beginPath(); ctx.ellipse(0, 0, 0.045, 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  for (let k = 0; k < 5; k++) for (const side of [-1, 1]) grain(side * 0.055, y + tall * 0.5 + k * tall * 0.095, -side * 0.45, side < 0 ? INK.straw : INK.gold);
  grain(0, y + tall, 0, INK.straw);
}

function sunflower(ctx: Ctx, s: number, y: number, size: number): void {
  for (const [petals, long, colour, turn] of [[12, 1, INK.gold, 0], [12, 0.82, '#ffd84d', 0.26]] as const) {
    ctx.fillStyle = colour;
    for (let k = 0; k < petals; k++) {
      ctx.save(); ctx.translate(s, y); ctx.rotate(turn + (k * Math.PI * 2) / petals);
      ctx.beginPath(); ctx.ellipse(size * 0.6 * long, 0, size * 0.42 * long, size * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = INK.brown;
  ctx.beginPath(); ctx.arc(s, y, size * 0.36, 0, Math.PI * 2); ctx.fill();
}

/** A grain elevator: a tall house on a long low one. */
function elevator(ctx: Ctx, s: number, y: number, size: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(s - 0.45 * size, y, 1.1 * size, 0.42 * size);
  ctx.fillRect(s - 0.2 * size, y, 0.42 * size, 0.72 * size);
  ctx.beginPath(); ctx.moveTo(s - 0.26 * size, y + 0.72 * size); ctx.lineTo(s + 0.01 * size, y + 0.95 * size); ctx.lineTo(s + 0.28 * size, y + 0.72 * size); ctx.fill();
}

/** Roofs of the town, peeping over a hill. */
function town(ctx: Ctx, from: number, to: number, y: number): void {
  const random = seededRandom(99163), colours = [INK.red, INK.orange, '#b8452f', INK.gold];
  for (let s = from; s < to;) {
    const wide = 0.16 + random() * 0.14, tall = 0.1 + random() * 0.16;
    ctx.fillStyle = colours[Math.floor(random() * colours.length)];
    ctx.beginPath(); ctx.moveTo(s, y); ctx.lineTo(s, y + tall); ctx.lineTo(s + wide / 2, y + tall + 0.1); ctx.lineTo(s + wide, y + tall); ctx.lineTo(s + wide, y); ctx.fill();
    s += wide * 0.9;
  }
}

/** Paints one side, front at the left. */
function paintHillside(ctx: Ctx): void {
  const { length, low, high } = WRAP;
  ctx.fillStyle = INK.white;
  ctx.fillRect(0, low, length, high - low);

  // Ahead of the front wheel: clouds, pines, and a gold field under a navy hill.
  cloud(ctx, 0.95, 1.2, 0.62, INK.sky);
  hill(ctx, [[1.1, 0.9], [2.2, 1.3], [3.2, 1.44], [4.4, 1.2], [5.2, 0.7]], INK.navy);
  hill(ctx, [[0.8, 0.8], [2, 1.14], [3.2, 1.3], [4.4, 1.0], [5.1, 0.6]], INK.gold, INK.straw);
  hill(ctx, [[0.0, 0.62], [1.2, 0.86], [2.4, 0.95], [3.6, 1.1], [4.8, 0.7]], INK.pine, INK.green);
  // The front's orange runs round the corner, into a cloud.
  ctx.fillStyle = INK.orange;
  ctx.beginPath(); ctx.moveTo(0, 1.24); ctx.quadraticCurveTo(0.42, 1.2, 0.5, 0.6); ctx.lineTo(0, 0.6); ctx.fill();
  cloud(ctx, 0.42, 0.72, 0.4, INK.white);
  pine(ctx, 0.52, 0.8, 0.58, INK.pine);
  pine(ctx, 0.86, 0.76, 0.46, INK.green);
  hill(ctx, [[0.0, 0.62], [0.8, 0.66], [1.9, 0.5], [2.6, 0.42]], INK.leaf);
  for (const [s, tall] of [[1.12, 0.62], [1.36, 0.8], [1.6, 0.68]]) wheat(ctx, s, 0.34, tall);

  // Between the wheels: the town under a wide sky, and hill after hill.
  ctx.save();
  ctx.beginPath(); ctx.moveTo(3.5, 1.2); flow(ctx, [[3.5, 1.2], [4.6, 1.5], [6, 1.42], [7.4, 1.52], [8.8, 1.5]]); ctx.lineTo(8.8, 0.5); ctx.lineTo(3.5, 0.5); ctx.clip();
  ctx.fillStyle = INK.sky; ctx.fillRect(3.5, 0.5, 5.3, 1.1);
  cloud(ctx, 5.1, 1.24, 0.46, INK.pale);
  cloud(ctx, 6.7, 1.3, 0.4, INK.white);
  ctx.restore();
  hill(ctx, [[3.3, 0.9], [4.1, 1.08], [5.2, 0.98], [6.2, 0.8]], INK.red);
  town(ctx, 3.95, 5.3, 1.0);
  elevator(ctx, 3.72, 1.0, 0.5, INK.navy);
  hill(ctx, [[5.2, 0.6], [6.2, 1.14], [7.2, 1.3], [8.4, 1.0]], INK.navy);
  hill(ctx, [[5.4, 0.6], [6.5, 1.0], [7.5, 1.16], [8.6, 0.9]], INK.gold, INK.straw);
  hill(ctx, [[3.2, 0.62], [4.3, 0.9], [5.6, 0.86], [6.8, 0.6], [7.6, 0.45]], INK.green, INK.leaf);
  hill(ctx, [[4.6, 0.3], [5.8, 0.62], [7.0, 0.84], [8.4, 0.72]], INK.leaf, '#a9d160');
  hill(ctx, [[3.2, 0.5], [4.6, 0.52], [6, 0.4], [7.2, 0.32]], INK.pine);
  for (const [s, tall] of [[5.0, 0.5], [5.2, 0.4]]) pine(ctx, s, 0.82, tall, INK.pine);

  // The band the windows sit in.
  ctx.fillStyle = INK.glass;
  ctx.beginPath(); ctx.roundRect(BAND.from, BAND.low, BAND.to - BAND.from, BAND.high - BAND.low, 0.12); ctx.fill();

  // Over the back: a green hill as tall as the windows, the sky behind it.
  ctx.save();
  ctx.beginPath(); ctx.moveTo(8.0, low); flow(ctx, [[8.0, 1.0], [8.9, 2.3], [10, 2.78]]); ctx.lineTo(10, low); ctx.lineTo(8.0, low); ctx.clip();
  ctx.fillStyle = INK.sky; ctx.fillRect(7.5, low, 2.5, 3);
  cloud(ctx, 9.7, 2.25, 0.5, INK.white);
  ctx.fillStyle = INK.pale; ctx.beginPath(); ctx.moveTo(8.8, 1.6); ctx.lineTo(9.4, 2.12); ctx.lineTo(9.65, 1.9); ctx.lineTo(9.8, 2.0); ctx.lineTo(10, 1.86); ctx.lineTo(10, 1.5); ctx.fill();
  hill(ctx, [[8.4, 1.4], [9.3, 1.75], [10, 1.72]], INK.orange, INK.straw);
  hill(ctx, [[8.2, 1.2], [9.2, 1.5], [10, 1.42]], INK.red);
  ctx.restore();
  ctx.fillStyle = INK.green;
  ctx.beginPath(); ctx.moveTo(7.6, 0.9); flow(ctx, [[7.6, 0.9], [8.35, 1.62], [9.0, 2.42]]); flow(ctx, [[9.0, 2.42], [9.05, 1.7], [9.5, 1.2], [10, 1.08]]); ctx.lineTo(10, low); ctx.lineTo(7.6, low); ctx.fill();
  hill(ctx, [[7.9, 0.8], [8.9, 1.02], [10, 0.94]], INK.leaf, '#a9d160');
  hill(ctx, [[8.2, 0.5], [9.2, 0.72], [10, 0.7]], INK.navy);
  for (const [s, y, size] of [[6.72, 0.86, 0.23], [7.02, 0.6, 0.19], [6.42, 0.58, 0.17]]) sunflower(ctx, s, y, size);
}

/** Paints the front, `x` out from its middle: a navy shield between orange hills round the lamps. */
function paintNose(ctx: Ctx, half: number): void {
  const { low, high } = WRAP;
  ctx.fillStyle = INK.white;
  ctx.fillRect(-half, low, half * 2, high - low);
  // The dark glass runs on round the windscreen, as on the sides.
  ctx.fillStyle = INK.glass;
  ctx.fillRect(-half + 0.24, 1.3, (half - 0.24) * 2, 1.17);
  ctx.fillStyle = INK.orange;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * half, 1.24); ctx.bezierCurveTo(side * 0.85, 1.28, side * 0.45, 1.2, side * 0.3, 0.7); ctx.lineTo(side * 0.3, low); ctx.lineTo(side * half, low); ctx.fill();
  }
  ctx.fillStyle = INK.navy;
  ctx.beginPath(); ctx.moveTo(-0.62, 1.29); ctx.lineTo(0.62, 1.29); ctx.quadraticCurveTo(0.5, 0.9, 0, 0.84); ctx.quadraticCurveTo(-0.5, 0.9, -0.62, 1.29); ctx.fill();
}

/** Paints the sides, `width` pixels across, and the front to go with them. */
export function paintHillsBus(width: number): Painting {
  const { length, low, high } = WRAP;
  const half = 1.25, wide = Math.round(width / 4), perMetre = wide / (half * 2);
  const front = document.createElement('canvas');
  front.width = wide;
  front.height = Math.round((high - low) * perMetre);
  const ctx = front.getContext('2d')!;
  ctx.translate(wide / 2, front.height + low * perMetre);
  ctx.scale(perMetre, -perMetre);
  paintNose(ctx, half);
  const sides = bothSides(width, (side, right) => {
    // On the right side the front of the bus is at the right.
    if (right) { side.translate(length, 0); side.scale(-1, 1); }
    paintHillside(side);
  });
  return { sides, nose: { map: pictureOf(front), half } };
}
