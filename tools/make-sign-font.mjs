/**
 * Makes the font the shop signs are lettered in (src/shopSigns.ts): DejaVu Sans Bold, cut down to
 * the letters signs use, as the outline data three.js's Font reads. The same typeface as the
 * hand-made landmark signs, which Blender letters in by default.
 *
 *   node tools/make-sign-font.mjs [path/to/DejaVuSans-Bold.ttf]
 *
 * Default font path: /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf (the fonts-dejavu-core package).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';

const source = process.argv[2] ?? '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const OUT = new URL('../src/fonts/dejavu-sans-bold.json', import.meta.url);
/** Printable ASCII, and the accented letters in Pullman's shop names. */
const LETTERS = [...Array.from({ length: 95 }, (_, k) => String.fromCharCode(32 + k)), ...'éëèáíóúñüöäÉ’'];

const font = opentype.loadSync(source);
const round = (v) => Math.round(v);
const glyphs = {};
for (const letter of LETTERS) {
  const glyph = font.charToGlyph(letter);
  if (!glyph || glyph.index === 0) continue;
  const o = [];
  for (const c of glyph.path.commands) {
    // three.js's Font reads the end point first, then the control points.
    if (c.type === 'M') o.push('m', round(c.x), round(c.y));
    else if (c.type === 'L') o.push('l', round(c.x), round(c.y));
    else if (c.type === 'Q') o.push('q', round(c.x), round(c.y), round(c.x1), round(c.y1));
    else if (c.type === 'C') o.push('b', round(c.x), round(c.y), round(c.x1), round(c.y1), round(c.x2), round(c.y2));
  }
  const box = glyph.getBoundingBox();
  glyphs[letter] = { ha: round(glyph.advanceWidth), x_min: round(box.x1), x_max: round(box.x2), o: o.join(' ') };
}
const data = {
  glyphs,
  familyName: 'DejaVu Sans',
  ascender: font.ascender,
  descender: font.descender,
  underlinePosition: font.tables.post.underlinePosition,
  underlineThickness: font.tables.post.underlineThickness,
  boundingBox: { xMin: font.tables.head.xMin, yMin: font.tables.head.yMin, xMax: font.tables.head.xMax, yMax: font.tables.head.yMax },
  resolution: font.unitsPerEm,
  // The licence asks for its notice in every copy (src/fonts/LICENSE-DejaVu.txt).
  original_font_information: { license: readFileSync(new URL('../src/fonts/LICENSE-DejaVu.txt', import.meta.url), 'utf8') },
};
writeFileSync(OUT, JSON.stringify(data) + '\n');
console.log(`${Object.keys(glyphs).length} letters → ${OUT.pathname}`);
