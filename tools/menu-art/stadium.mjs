// Paints the start screen's background, game night at the stadium, for src/ui/stadium.webp.
//
// stadium-scene.webp is the map's own stadium, captured at dusk in fall with its sky cut away. The sky, fireworks, crowd,
// floodlight and scoreboard are painted here, and the real logos and lettering are painted over (CLAUDE.md: no WSU logos).
// To redo it: run `pnpm dev`, open /tools/menu-art/stadium.html in a browser, and save the picture.
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, B = (a, b) => a + R() * (b - a), pick = (l) => l[Math.floor(R() * l.length)];
const W = 1600, H = 1000, img = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
const grad = (g, stops, y0 = 0, y1 = H) => { const f = g.createLinearGradient(0, y0, 0, y1); for (const [a, c] of stops) f.addColorStop(a, c); g.fillStyle = f; g.fillRect(0, 0, W, H); };
const glow = (g, x, y, r, c, a = 1, mode = 'screen') => { g.save(); g.globalCompositeOperation = mode; g.globalAlpha = a; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, c); f.addColorStop(0.15, c + '99'); f.addColorStop(0.4, c + '3a'); f.addColorStop(0.7, c + '10'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
/** A painted cloud: puffs heaped on a flat base, shaded from its dark top to a lit underside. */
function cloud(g, x, y, w, h, top, under, a) {
  const [c, k] = make(), n = Math.round(w / 5);
  for (let i = 0; i < n; i++) { const t = B(-1, 1), hump = (1 - t * t) * (0.55 + 0.45 * Math.sin(t * 5 + x)), r = B(0.13, 0.3) * h * (0.1 + 1.15 * hump) + 1.5; const px = x + t * w / 2, py = y - B(0, 1) * h * 0.75 * hump; k.globalAlpha = B(0.5, 0.95); const f = k.createRadialGradient(px, py, r * 0.2, px, py, r * 1.5); f.addColorStop(0, '#fff'); f.addColorStop(0.7, '#fffc'); f.addColorStop(1, '#fff0'); k.fillStyle = f; k.beginPath(); k.ellipse(px, py, r * 1.9, r, 0, 0, 7); k.fill(); }
  k.globalAlpha = 1; k.globalCompositeOperation = 'source-in'; const f = k.createLinearGradient(0, y - h * 0.9, 0, y + h * 0.3); f.addColorStop(0, top); f.addColorStop(0.75, under); f.addColorStop(1, under); k.fillStyle = f; k.fillRect(0, 0, W, H);
  // Loose strokes along it, as if brushed.
  k.globalCompositeOperation = 'source-atop'; for (let i = 0; i < w / 5; i++) { k.globalAlpha = B(0.05, 0.16); k.strokeStyle = pick([under, top, '#fff2d8']); k.lineWidth = B(2, 9); const px = x + B(-0.5, 0.5) * w, py = y - B(-0.2, 0.9) * h; k.beginPath(); k.moveTo(px, py); k.quadraticCurveTo(px + 25, py - B(-4, 12), px + B(40, 90), py + B(-4, 4)); k.stroke(); }
  g.save(); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore();
}
const stars = (g, n, low) => { for (let i = 0; i < n; i++) { g.globalAlpha = B(0.25, 0.9) * (1 - (i % 10) / 14); g.fillStyle = pick(['#fff', '#ffe9c8', '#d9e4ff']); g.beginPath(); g.arc(B(0, W), B(0, low) * R(), B(0.6, 1.7), 0, 7); g.fill(); } g.globalAlpha = 1; };
function firework(g, x, y, r, c, tip) {
  g.save(); g.globalCompositeOperation = 'screen'; glow(g, x, y, r * 1.25, c, 0.45); g.lineCap = 'round';
  for (const [k, n] of [[1, 34], [0.62, 22]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + B(-0.06, 0.06), l = r * k * B(0.85, 1.05), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l + r * 0.16 * k; const f = g.createLinearGradient(x, y, ex, ey); f.addColorStop(0, c + '00'); f.addColorStop(0.45, c + 'aa'); f.addColorStop(1, tip); g.strokeStyle = f; g.lineWidth = B(1.6, 3.2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6 - r * 0.03, ex, ey); g.stroke(); g.fillStyle = tip; g.beginPath(); g.arc(ex, ey, B(1.6, 3.4), 0, 7); g.fill(); }
  g.restore();
}
/** Copies a clean strip of field over a mark, with soft edges. */
function patch(g, x0, y0, x1, y1, dx, dy) { const w = x1 - x0, h = y1 - y0, c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); k.drawImage(g.canvas, x0 + dx, y0 + dy, w, h, 0, 0, w, h); k.globalCompositeOperation = 'destination-in'; const f = k.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#0000'); f.addColorStop(0.08, '#000'); f.addColorStop(0.92, '#000'); f.addColorStop(1, '#0000'); k.fillStyle = f; k.fillRect(0, 0, w, h); g.drawImage(c, x0, y0); }
function crowd(g, points, size, count) {
  const path = new Path2D('M' + points.map((p) => p.join(' ')).join('L') + 'Z'); g.fillStyle = '#6a1626'; g.fill(path); const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), fans = [];
  for (let i = 0; i < count; i++) { const x = B(Math.min(...xs), Math.max(...xs)), y = B(Math.min(...ys), Math.max(...ys)); if (g.isPointInPath(path, x, y)) fans.push([x, y]); }
  for (const [x, y] of fans.sort((a, b) => a[1] - b[1])) { const s = size(x, y) * B(0.85, 1.15); if (R() < 0.05) continue; const c = pick(['#b01c36', '#c4203c', '#98182e', '#a81a32', '#c93a50', '#8f979c', '#6d767c', '#efe8dc', '#7d1426']); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s * 0.62, s * 0.75, 0, 0, 7); g.fill(); g.fillStyle = pick(['#f0c49a', '#d9a273', '#a8714a', '#6e452c', '#e8b48a']); g.beginPath(); g.arc(x, y - s * 0.86, s * 0.24, 0, 7); g.fill(); if (R() < 0.16) { g.strokeStyle = c; g.lineWidth = s * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.2); g.lineTo(x - s * 0.7, y - s * 1.2); g.moveTo(x + s * 0.45, y - s * 0.2); g.lineTo(x + s * 0.7, y - s * 1.2); g.stroke(); } }
}
async function gameNight() {
  const [c, g] = make(); grad(g, [[0, '#0a1030'], [0.2, '#1d1540'], [0.36, '#4a1840'], [0.48, '#8c2440'], [0.56, '#d8574a'], [0.62, '#ffb27a']]); stars(g, 240, 420);
  for (const [x, y, w, h, a] of [[1180, 300, 620, 90, 0.55], [260, 340, 560, 80, 0.6], [760, 410, 760, 70, 0.7], [1450, 420, 460, 60, 0.6], [60, 200, 420, 60, 0.35]]) cloud(g, x, y, w, h, '#3b1a44', '#c8425a', a);
  firework(g, 190, 175, 150, '#e0304c', '#ffd2cc'); firework(g, 440, 95, 88, '#f3c46a', '#fff3cf'); firework(g, 1330, 118, 128, '#d6dde2', '#ffffff'); firework(g, 1145, 66, 70, '#e0304c', '#ffd2cc'); firework(g, 70, 385, 62, '#f3c46a', '#fff3cf');
  const [l, k] = make(); k.filter = 'brightness(1.5) saturate(1.12) contrast(1.04)'; k.drawImage(await img('./stadium-scene.webp'), 0, 0); k.filter = 'none';
  patch(k, 612, 676, 792, 718, 178, 2); patch(k, 275, 752, 385, 784, 205, 4); patch(k, 788, 758, 850, 806, -70, -1);
  k.save(); k.globalCompositeOperation = 'source-atop'; const wall = k.createLinearGradient(0, 385, 0, 560); wall.addColorStop(0, '#2d3444'); wall.addColorStop(1, '#4b4652'); k.fillStyle = wall; k.fillRect(1127, 388, 25, 90); k.restore();
  // Plain paint over the lettering under the roof.
  k.save(); k.fillStyle = '#262c3a'; k.fill(new Path2D('M1440 372L1482 342L1600 300V326L1482 362z')); k.restore();
  const near = (x, y) => 3.4 + Math.max(0, Math.abs(x - 800) - 250) / 88 + Math.max(0, y - 590) / 40;
  crowd(k, [[0, 447], [200, 476], [330, 491], [420, 511], [550, 552], [530, 558], [0, 560]], near, 3600);
  crowd(k, [[0, 596], [560, 577], [700, 566], [872, 566], [872, 600], [600, 604], [400, 622], [200, 652], [0, 686]], near, 3600);
  crowd(k, [[985, 598], [1060, 566], [1230, 552], [1600, 538], [1600, 782], [1300, 688], [1100, 624], [1000, 604]], near, 3000);
  // The scoreboard, in our own lettering.
  k.fillStyle = '#17090d'; k.fillRect(712, 460, 182, 86); const b = k.createLinearGradient(0, 464, 0, 542); b.addColorStop(0, '#d42a46'); b.addColorStop(1, '#8c1428'); k.fillStyle = b; k.fillRect(717, 465, 172, 76); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#fff6e4'; k.shadowColor = '#ffd9a0'; k.shadowBlur = 9; k.font = "800 37px Sansita, 'Sansita'"; k.fillText('GO', 803, 485); k.fillText('COUGS!', 803, 521); k.shadowBlur = 0;
  // The floodlit field, and shade towards the camera.
  k.globalCompositeOperation = 'source-atop'; const f = k.createRadialGradient(800, 700, 60, 800, 700, 900); f.addColorStop(0, '#fff2c455'); f.addColorStop(0.5, '#ffe2a01c'); f.addColorStop(1, '#0a103055'); k.fillStyle = f; k.fillRect(0, 0, W, H);
  g.drawImage(l, 0, 0); const lamps = [[423, 407, 1], [1542, 180, 1.7], [1400, 263, 1.3], [1307, 315, 1], [1241, 353, 0.8], [1195, 380, 0.65]];
  g.save(); g.globalCompositeOperation = 'screen'; for (const [x, y, s] of lamps) { const aim = Math.atan2(720 - y, 800 - x); for (const spread of [-0.2, 0.05, 0.28]) { const a = aim + spread, len = 620 * Math.sqrt(s), t = 0.055; const q = g.createRadialGradient(x, y, 8, x, y, len); q.addColorStop(0, '#fff0c844'); q.addColorStop(1, '#fff0c800'); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - t) * len, y + Math.sin(a - t) * len); g.lineTo(x + Math.cos(a + t) * len, y + Math.sin(a + t) * len); g.fill(); } } g.restore();
  for (const [x, y, s] of lamps) { glow(g, x, y, 150 * s, '#ffe6b0', 0.75); glow(g, x, y, 48 * s, '#ffffff', 0.9); } glow(g, 803, 503, 210, '#e23350', 0.4);
  for (let i = 0; i < 130; i++) { g.save(); g.translate(B(0, W), B(20, 900)); g.rotate(B(0, 6)); g.globalAlpha = B(0.55, 0.95); g.fillStyle = pick(['#c4203c', '#e8e2d6', '#9aa3a8', '#c4203c']); const s = B(3, 8); g.fillRect(-s / 2, -s / 3, s, s * 0.6); g.restore(); }
  return c;
}
await document.fonts.load("800 37px Sansita", 'GO COUGS!');
const picture = new Image();
picture.src = (await gameNight()).toDataURL('image/webp', 0.9);
document.body.append(picture);
window.menuArt = { stadium: picture.src };
