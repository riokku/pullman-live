// Draws the app icons and the link picture out of the menu's own art (src/ui/): the start
// screen's cougar bus for both, and its stadium, sign and pennants for the link.
const picture = async (name) => { const image = new Image(); image.src = `../../src/ui/${name}.webp`; await image.decode(); return image; };
const [stadium, title, pennants, cougarArt] = await Promise.all(['stadium', 'home-title', 'bunting', 'home-bus'].map(picture));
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

/** The cougar bus lifted off its stones, cut out along its underside and front wheel. */
const cougarBus = (() => {
  const [canvas, g] = sheet(520, 300);
  const outline = new Path2D('M0 0H520V212L440 233H398L225 248L112 260V272L12 252z');
  outline.ellipse(194, 238, 30, 30.5, 0, 0, 7);
  g.clip(outline); g.drawImage(cougarArt, 0, 0);
  return canvas;
})();

/**
 * The cougar bus on a floodlit field, with full stands behind and a firework above. Drawn plainer than the start screen's
 * stadium, to stay clear when it's tiny. `room` shrinks the bus and lights for icons that phones crop to a circle.
 */
function icon(size, room = 1) {
  const [canvas, g] = sheet(512, 512), at = (v) => 256 + (v - 256) * room;
  const sky = g.createLinearGradient(0, 0, 0, 290);
  sky.addColorStop(0, '#0d1236'); sky.addColorStop(0.45, '#4d1743'); sky.addColorStop(0.8, '#b0304a'); sky.addColorStop(1, '#f08a5a');
  g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
  // A gold firework.
  const fx = 256, fy = at(92);
  glow(g, fx, fy, 135 * room, '255 176 84', 0.6); g.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, reach = (i % 2 ? 54 : 78) * room, x = fx + Math.cos(a) * reach, y = fy + Math.sin(a) * reach + 5 * room;
    const ray = g.createLinearGradient(fx, fy, x, y);
    ray.addColorStop(0.1, 'rgb(255 170 70 / 0)'); ray.addColorStop(1, '#ffdf9a');
    g.strokeStyle = ray; g.lineWidth = 4.5 * room; g.beginPath(); g.moveTo(fx, fy); g.lineTo(x, y); g.stroke();
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x, y, (i % 2 ? 4.5 : 6) * room, 0, 7); g.fill();
  }
  // The stands, dotted with fans, curving up to each side.
  const stands = new Path2D('M0 196Q250 292 512 196V400H0z');
  g.fillStyle = '#6a1428'; g.fill(stands);
  g.save(); g.clip(stands);
  for (let row = 0; row < 13; row++) for (let i = 0; i < 40; i++) {
    const x = i * 13.4 + (row % 2) * 6.7, bend = 48 * (1 - ((x - 256) / 256) ** 2);
    g.fillStyle = ['#d8324c', '#b01e38', '#efe6d8', '#c4263f', '#9aa3a8', '#a81a32', '#e04a60'][(i * 5 + row * 3) % 7];
    g.beginPath(); g.arc(x, 210 + bend + row * 12, 4.8, 0, 7); g.fill();
  }
  // Dimmed, so the crimson bus stands out from them.
  g.fillStyle = 'rgb(28 8 34 / 0.55)'; g.fillRect(0, 0, 512, 512);
  g.restore();
  // The field, with its yard lines.
  const field = new Path2D('M0 322Q256 296 512 322V512H0z'), grass = g.createLinearGradient(0, 305, 0, 512);
  grass.addColorStop(0, '#4f9a3c'); grass.addColorStop(1, '#1d5a2a');
  g.fillStyle = grass; g.fill(field); g.strokeStyle = '#2a0c14'; g.lineWidth = 9; g.stroke(new Path2D('M-9 320Q256 294 521 320'));
  g.save(); g.clip(field); g.strokeStyle = 'rgb(255 255 255 / 0.6)'; g.lineWidth = 6;
  for (const i of [-4, -3, -2, -1, 0, 1, 2, 3, 4]) { g.beginPath(); g.moveTo(256 + i * 62, 296); g.lineTo(256 + i * 128, 520); g.stroke(); }
  g.restore();
  // Floodlights on their towers.
  for (const side of [-1, 1]) {
    const x = 256 + side * (room < 1 ? 128 : 188), y = at(118);
    g.fillStyle = '#1c1a30'; g.fillRect(x - 5 * room, y, 10 * room, 232 - y);
    glow(g, x, y, 105 * room, '255 236 190', 0.95);
    g.fillStyle = '#fffbe8'; for (const row of [-1, 0, 1]) { g.beginPath(); g.roundRect(x - 31 * room, y + (row * 17 - 6) * room, 62 * room, 12 * room, 4); g.fill(); }
  }
  const w = 470 * room, h = w * (300 / 520), x = 256 - w / 2, y = 256 + 196 * room - h;
  g.save(); g.filter = 'blur(5px)'; g.fillStyle = 'rgb(4 18 8 / 0.7)'; g.beginPath(); g.ellipse(x + w * 0.52, y + h * 0.83, w * 0.47, w * 0.045, -0.17, 0, 7); g.fill(); g.restore();
  // A rim of floodlight round the bus keeps its edge clear.
  g.save(); g.shadowColor = 'rgb(255 232 180 / 0.95)'; g.shadowBlur = 13; g.imageSmoothingQuality = 'high'; g.drawImage(cougarBus, x, y, w, h); g.restore();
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
