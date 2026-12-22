// Paints the menus' pictures (roof tiles, timber, plaster and the start screen's evening hills)
// as small SVG files in src/ui/. Run it again after changing a colour or shape here:
//   node tools/make-ui-art.mjs
// The look they belong to: docs/decisions/0182-storybook-menus.md
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../src/ui/', import.meta.url);
mkdirSync(OUT, { recursive: true });

/** The same numbers every run, so a rerun only changes what was meant to change. */
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const between = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];
const n = (x) => String(Math.round(x * 10) / 10);
const save = (name, width, height, body, extra = '') => writeFileSync(new URL(name, OUT),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${extra}>${body}</svg>\n`);

const TERRACOTTA = ['#b5492d', '#c25634', '#a8412a', '#cb6540', '#b04e35'];

/** One round-ended roof tile: a shaded edge, the face, and a brush of light down its left. */
function tile(x, y, w, h, colour) {
  const r = w / 2;
  const shape = (inset, drop) => `M${n(x + inset)} ${n(y)}V${n(y + h - r + drop)}a${n(r - inset)} ${n(r - inset)} 0 0 0 ${n(w - 2 * inset)} 0V${n(y)}z`;
  return `<path d="${shape(0, 0)}" fill="#6e2618"/><path d="${shape(0.8, -1.8)}" fill="${colour}"/>`
    + `<path d="M${n(x + 4)} ${n(y + 2)}V${n(y + h - r - 1)}" stroke="#ffc993" stroke-opacity=".38" stroke-width="2.4" stroke-linecap="round"/>`;
}

/** A strip of roof that repeats sideways, with a scalloped lower edge. */
function roof() {
  const w = 20, across = 8, wide = w * across;
  let body = '';
  for (const [y, shift] of [[17, 0], [7, w / 2], [-3, 0]]) {
    const colours = Array.from({ length: across }, () => pick(TERRACOTTA));
    // Tiles past the right edge repeat the first ones, so the strip joins up with itself.
    for (let i = shift ? -1 : 0; i < across; i++) body += tile(i * w + shift, y, w, 19, colours[(i + across) % across]);
  }
  save('roof.svg', wide, 36, `${body}<path d="M0 1.5H${wide}" stroke="#ffd9a3" stroke-opacity=".55" stroke-width="3"/>`);
}

/** Broad strokes along a surface that wrap round its sides, so it repeats without a seam. */
function strokes(w, h, count, colours, [thin, thick], [short, long], opacity) {
  let body = '';
  for (let i = 0; i < count; i++) {
    const x = between(0, w), y = between(2, h - 2), length = between(short, long), bend = between(-1.5, 1.5);
    const look = `stroke="${pick(colours)}" stroke-width="${n(between(thin, thick))}" stroke-opacity="${opacity}"`;
    for (const at of [x, x - w]) {
      if (at + length > 0) body += `<path d="M${n(at)} ${n(y)}q${n(length / 2)} ${n(bend)} ${n(length)} 0" ${look}/>`;
    }
  }
  return `<g fill="none" stroke-linecap="round">${body}</g>`;
}

function timber() {
  const w = 260, h = 66;
  let boards = '';
  for (const [i, colour] of ['#754526', '#6c3e21', '#794a2a'].entries()) {
    boards += `<path d="M0 ${i * 22}h${w}v22H0z" fill="${colour}"/><path d="M0 ${i * 22 + 1}h${w}" stroke="#a86f42" stroke-opacity=".55" stroke-width="1.4"/><path d="M0 ${i * 22 + 21.4}h${w}" stroke="#41220f" stroke-opacity=".75" stroke-width="1.6"/>`;
  }
  save('timber.svg', w, h, boards + strokes(w, h, 26, ['#8f5a34', '#583019'], [1, 2.2], [30, 100], 0.4));
}

function plaster() {
  const w = 280, h = 280;
  save('plaster.svg', w, h, `<path d="M0 0h${w}v${h}H0z" fill="#fbf0d8"/>`
    + strokes(w, h, 34, ['#fff8e6', '#f5e5c4', '#fdf4de'], [9, 20], [50, 130], 0.28));
}

/** A rolling hill: a smooth line through random heights, filled to the bottom. */
function hill(width, bottom, base, swell, steps, fill) {
  const step = width / steps;
  let y = base, d = `M0 ${n(y)}`;
  const heights = [];
  for (let i = 0; i < steps; i++) {
    const next = base + between(-swell, swell);
    d += `C${n(i * step + step / 2)} ${n(y)} ${n(i * step + step / 2)} ${n(next)} ${n((i + 1) * step)} ${n(next)}`;
    heights.push([y, next]);
    y = next;
  }
  const heightAt = (x) => {
    const i = Math.min(steps - 1, Math.max(0, Math.floor(x / step)));
    const t = x / step - i, s = t * t * (3 - 2 * t);
    return heights[i][0] * (1 - s) + heights[i][1] * s;
  };
  return { svg: `<path d="${d}V${bottom}H0z" fill="${fill}"/>`, heightAt };
}

function house(x, y, size, roofColour) {
  const w = 46 * size, h = 30 * size, peak = 27 * size, lean = between(-1.5, 1.5) * size;
  const wall = pick(['#d9a868', '#cf9a5c', '#e0b478']);
  const window = (wx) => `<rect x="${n(x + wx * w)}" y="${n(y - h * 0.72)}" width="${n(8 * size)}" height="${n(11 * size)}" rx="1.5" fill="#ffd978"/>`;
  return `<path d="M${n(x + w * 0.68)} ${n(y - h - peak * 0.95)}h${n(8 * size)}v${n(20 * size)}h${n(-8 * size)}z" fill="#5d6470"/>`
    + `<path d="M${n(x)} ${n(y + 8)}V${n(y - h)}h${n(w)}V${n(y + 8)}z" fill="${wall}"/><path d="M${n(x + w * 0.7)} ${n(y + 8)}V${n(y - h)}h${n(w * 0.3)}V${n(y + 8)}z" fill="#3b2a3f" fill-opacity=".28"/>`
    + window(0.14) + window(0.62)
    + `<path d="M${n(x + w * 0.41)} ${n(y + 8)}v${n(-18 * size)}q${n(4.5 * size)} ${n(-6 * size)} ${n(9 * size)} 0v${n(18 * size)}z" fill="#5a2f1c"/>`
    + `<path d="M${n(x - 6 * size)} ${n(y - h + 4 * size)}L${n(x + w / 2 + lean)} ${n(y - h - peak)}L${n(x + w + 6 * size)} ${n(y - h + 4 * size)}z" fill="${roofColour}"/>`
    + `<path d="M${n(x - 6 * size)} ${n(y - h + 4 * size)}L${n(x + w / 2 + lean)} ${n(y - h - peak)}" stroke="#ffbf80" stroke-opacity=".6" stroke-width="${n(2.4 * size)}" stroke-linecap="round"/>`;
}

function pine(x, y, size, fill) {
  let d = '';
  for (const [up, half] of [[0, 15], [16, 12], [31, 8.5]]) d += `M${n(x - half * size)} ${n(y - up * size)}L${n(x)} ${n(y - (up + 27) * size)}L${n(x + half * size)} ${n(y - up * size)}z`;
  return `<path d="${d}" fill="${fill}"/>`;
}

/** The start screen while the town loads: lit windows among the Palouse hills, just after sunset. */
function evening() {
  const w = 1600, h = 1000;
  let body = '<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#0e2a38"/><stop offset=".42" stop-color="#1d5561"/><stop offset=".62" stop-color="#c98a55"/><stop offset=".72" stop-color="#f2bd6d"/></linearGradient>'
    + '<radialGradient id="g"><stop stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>'
    + `<path d="M0 0h${w}v${h}H0z" fill="url(#s)"/>`;
  for (let i = 0; i < 46; i++) body += `<circle cx="${n(between(0, w))}" cy="${n(between(0, 330))}" r="${n(between(0.8, 2.3))}" fill="#ffeec4" fill-opacity="${n(between(0.3, 0.9))}"/>`;
  // Long clouds with pointed ends, like one stroke of a wide brush.
  for (let i = 0; i < 13; i++) {
    const x = between(-100, w - 100), y = between(330, 640), l = between(220, 520), t = between(8, 20);
    body += `<path d="M${n(x)} ${n(y)}q${n(l * 0.4)} ${n(-t)} ${n(l)} ${n(-t * 0.3)}q${n(-l * 0.45)} ${n(t * 1.2)} ${n(-l)} ${n(t * 0.3)}z" fill="${pick(['#ffcf94', '#e79c62', '#f7b97a'])}" fill-opacity="${n(between(0.15, 0.4))}"/>`;
  }
  body += hill(w, h, 660, 34, 5, '#8c6a5c').svg + hill(w, h, 715, 34, 6, '#5d6250').svg;
  const town = hill(w, h, 800, 24, 6, '#37553f');
  body += town.svg;
  const homes = [];
  for (let x = 60; x < w - 60; x += between(66, 116)) homes.push([x, between(0.95, 1.5)]);
  for (const [x, size] of homes) if (random() < 0.7) body += pine(x - 14, town.heightAt(x) + 8, size * 1.25, '#1d4238');
  for (const [x, size] of homes) body += `<ellipse cx="${n(x + 24 * size)}" cy="${n(town.heightAt(x))}" rx="${n(80 * size)}" ry="${n(46 * size)}" fill="url(#g)"/>`;
  for (const [x, size] of homes) body += house(x, town.heightAt(x + 20) + 4, size, pick(['#a8452c', '#b9532f', '#8f3d2c', '#3f6478']));
  const near = hill(w, h, 890, 26, 5, '#15332f');
  body += near.svg;
  for (let x = 10; x < w; x += between(34, 150)) body += pine(x, near.heightAt(x) + 12, between(1, 2.1), pick(['#15332f', '#102a28']));
  save('evening.svg', w, h, body, ' preserveAspectRatio="xMidYMax slice"');
}

roof();
timber();
plaster();
evening();
