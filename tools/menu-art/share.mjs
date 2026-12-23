// Draws the app icons and the link picture out of the menu's own art (src/ui/): the bus for the icons, and the start
// screen's stadium, sign, pennants and cougar bus for the link.
const picture = async (name) => { const image = new Image(); image.src = `../../src/ui/${name}.webp`; await image.decode(); return image; };
const [busArt, stadium, title, pennants, cougarArt] = await Promise.all(['bus', 'stadium', 'home-title', 'bunting', 'home-bus'].map(picture));
await document.fonts.load('800 30px "Alegreya Sans"');

function sheet(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}
function glow(g, x, y, r, colour, strength) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgb(${colour} / ${strength})`); light.addColorStop(1, `rgb(${colour} / 0)`);
  g.fillStyle = light; g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** One of the menu's buses lifted off its stones, cut out along its underside and front wheel. */
function liftBus(art, underside, wheel) {
  const [canvas, g] = sheet(520, 300);
  const outline = new Path2D(`M0 0H520${underside}z`);
  outline.ellipse(...wheel, 0, 0, 7);
  g.save(); g.clip(outline); g.drawImage(art, 0, 0); g.restore();
  return [canvas, g];
}
const [cougarBus] = liftBus(cougarArt, 'V212L440 233H398L225 248L112 260V272L12 252', [194, 238, 30, 30.5]);
/** The plain bus, with its windows lit for the evening. */
const bus = (() => {
  const [canvas, g] = liftBus(busArt, 'V240L108 268V283L12 262', [180, 250, 32.5, 32.5]);
  const pixels = g.getImageData(0, 0, 520, 300), p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    const x = (i / 4) % 520, y = Math.floor(i / 4 / 520);
    // What's left of the stones between and beside the wheels: grey, but paler than a tyre.
    const grey = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 34;
    if (y > 254 && x > 100 && Math.hypot(x - 181, y - 250) > 19 && (grey && p[i] > 38 || Math.hypot(x - 181, y - 250) > 31 && p[i] < 120)) p[i + 3] = 0;
    const glass = p[i + 2] - p[i];
    if (glass < 12) continue;
    const bright = Math.min(1, glass / 34), warm = 0.82 + 0.18 * Math.sin(y / 9);
    p[i] += (255 * warm - p[i]) * bright; p[i + 1] += (196 * warm - p[i + 1]) * bright; p[i + 2] += (92 * warm - p[i + 2]) * bright;
  }
  g.putImageData(pixels, 0, 0);
  return canvas;
})();

/** A road climbing to the right under the bus's wheels, drawn in the current colour, and the bus's shadow on it. */
function underWheels(g, x, y, w, right, bottom) {
  const slope = -0.17, wheel = y + (283 / 520) * w, at = (px) => wheel - 0.035 * w + (px - x - 0.35 * w) * slope;
  g.beginPath(); g.moveTo(0, at(0)); g.lineTo(right, at(right)); g.lineTo(right, bottom); g.lineTo(0, bottom); g.fill();
  g.fillStyle = 'rgb(20 8 4 / 0.5)'; g.beginPath(); g.ellipse(x + w * 0.52, at(x + w * 0.52) + 0.012 * w, w * 0.47, w * 0.035, Math.atan(slope), 0, 7); g.fill();
}

/** The bus on a lamplit road under the moon. `room` shrinks the bus for icons that phones crop to a circle. */
function icon(size, room = 1) {
  const [canvas, g] = sheet(512, 512);
  const sky = g.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#0b2140'); sky.addColorStop(0.6, '#24507a'); sky.addColorStop(1, '#d9894e');
  g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  const moonX = 256 + 118 * room, moonY = 256 - 150 * room;
  glow(g, moonX, moonY, 120, '255 226 150', 0.55);
  g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(moonX, moonY, 34, 0, 7); g.fill();
  g.fillStyle = '#fff3d0';
  for (const [x, y, r] of [[70, 60, 4], [150, 110, 3], [215, 48, 3.5], [292, 96, 3], [110, 170, 3], [455, 190, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // The Palouse hills.
  g.fillStyle = '#1f4f4b'; g.fill(new Path2D('M0 300Q110 215 250 285T512 250V512H0z'));
  g.fillStyle = '#173c37'; g.fill(new Path2D('M0 345Q150 285 300 335T512 310V512H0z'));
  glow(g, 256, 350, 250, '255 176 84', 0.6);
  const w = 452 * room, h = w * (300 / 520), x = 256 - w / 2 - 1, y = 256 + 150 * room - h;
  const road = g.createLinearGradient(0, 330, 0, 512);
  road.addColorStop(0, '#6d4a34'); road.addColorStop(1, '#2a1a14');
  g.fillStyle = road; underWheels(g, x, y, w, 512, 512);
  g.imageSmoothingQuality = 'high'; g.drawImage(bus, x, y, w, h);
  const [small, s] = sheet(size, size);
  s.imageSmoothingQuality = 'high'; s.drawImage(canvas, 0, 0, size, size);
  return small.toDataURL('image/png');
}
/** The same icon with rounded corners, for places that show it as it is. */
async function rounded(size) {
  const image = new Image(); image.src = icon(size); await image.decode();
  const [canvas, g] = sheet(size, size);
  g.beginPath(); g.roundRect(0, 0, size, size, size * 0.21); g.clip(); g.drawImage(image, 0, 0);
  return canvas.toDataURL('image/png');
}

/** What a shared link shows: the start screen's game night, with its sign and the cougar bus out on the field. */
function linkPicture() {
  const [canvas, g] = sheet(1200, 630);
  g.imageSmoothingQuality = 'high'; g.drawImage(stadium, 0, 60, 1600, 840, 0, 0, 1200, 630);
  const shade = g.createLinearGradient(0, 400, 0, 630);
  shade.addColorStop(0, 'rgb(6 14 20 / 0)'); shade.addColorStop(1, 'rgb(6 14 20 / 0.8)');
  g.fillStyle = shade; g.fillRect(0, 400, 1200, 230);
  g.drawImage(pennants, 272, 196, 656, 83);
  g.drawImage(title, 180, -10, 840, 231);
  // The bus's shadow on the grass, then the bus.
  g.save(); g.filter = 'blur(5px)'; g.fillStyle = 'rgb(4 16 8 / 0.65)'; g.beginPath(); g.ellipse(608, 543, 176, 15, -0.17, 0, 7); g.fill(); g.restore();
  g.drawImage(cougarBus, 415, 368, 370, 213);
  g.font = '800 31px "Alegreya Sans"'; g.textAlign = 'center';
  g.fillStyle = 'rgb(10 6 6 / 0.8)'; g.fillText('Unofficial live 3D map with real-time buses', 601, 613);
  g.fillStyle = '#ffe9bd'; g.fillText('Unofficial live 3D map with real-time buses', 600, 611);
  return canvas.toDataURL('image/jpeg', 0.86);
}

const art = {
  'icons/icon-192.png': await rounded(192),
  'icons/icon-512.png': await rounded(512),
  'icons/icon-maskable-512.png': icon(512, 0.78),
  'icons/apple-touch-icon.png': icon(180),
  'share.jpg': linkPicture(),
};
for (const [name, url] of Object.entries(art)) {
  const figure = document.createElement('figure'), image = new Image(), link = document.createElement('a');
  image.src = link.href = url; link.download = link.textContent = name.split('/').pop();
  figure.append(image, link);
  document.getElementById('pieces').append(figure);
}
window.shareArt = art;
