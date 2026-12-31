// Builds the menus' pictures (shingle roofs, timber, planks, lanterns, flowers) as small lit 3D pieces,
// painted with the town's own shared sheet, and draws each to a picture for src/ui/.
//
// To redo them: run `pnpm dev`, open /tools/menu-art/ in a browser, and save each picture it lists.
// The look, and how the pieces stretch to fit: docs/decisions/0182-storybook-menus.md
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import opentype from 'opentype.js';
import { loadCarModel } from '../../src/drive/carModels.ts';
import { SHEET_GRID, SHEET_GUTTER, SHEET_SIZE, SWATCHES } from '../../src/paintedSheet.ts';
import { PLACE_CATEGORIES } from '../../src/palette.ts';
import { buildBus, buildDrivenBus } from '../../src/transit/busModel.ts';
import { paintWrap, wearWrap } from '../../src/transit/busWrap.ts';
import { castFrom, Rig } from '../../src/invasion/rig.ts';
import { cookPose, rolyPose } from '../../src/invasion/poses.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { iconSheet } from './icons.mjs';

/** Drawn at twice their size on the page, so they stay sharp on phones. */
const SHARP = 2;
/** How far along a roof, wall or board its middle repeats. The style sheet's slices rely on it. */
const REPEAT = 288;

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];
/** Restarts the dice, so the same piece comes out the same wherever it repeats. */
const reseed = (...key) => { seed = 1 + key.reduce((h, k) => (h * 31 + k * 7919 + 13) % 2147480000, 17); random(); random(); };

// ---- Paint

const sheet = await new Promise((done, failed) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = failed;
  image.src = '/models/painted_sheet.jpg';
});

const canvasOf = (n) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  return [canvas, canvas.getContext('2d')];
};
const textureOf = (canvas) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
const surface = (map, more = {}) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughness: 0.82, ...more });

/** One tile of the town's sheet in a colour, with loose brush strokes over it. */
function painted(swatch, colour, dark, light, along = 'y', strokes = 150) {
  const n = 512, [canvas, g] = canvasOf(n);
  const index = SWATCHES.indexOf(swatch), cell = SHEET_SIZE / SHEET_GRID, inside = cell - 2 * SHEET_GUTTER;
  g.save();
  if (along === 'x') { g.translate(n, 0); g.rotate(Math.PI / 2); }
  g.drawImage(sheet, (index % SHEET_GRID) * cell + SHEET_GUTTER, Math.floor(index / SHEET_GRID) * cell + SHEET_GUTTER, inside, inside, 0, 0, n, n);
  g.restore();
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'hard-light'; g.fillStyle = colour; g.globalAlpha = 0.82; g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
  for (let i = 0; i < strokes; i++) {
    g.globalAlpha = between(0.05, 0.22); g.strokeStyle = random() < 0.5 ? dark : light; g.lineWidth = between(1.5, 11);
    const x = between(0, n), y = between(0, n), l = between(30, 170), a = between(-9, 9), b = between(-5, 5);
    g.beginPath(); g.moveTo(x, y);
    if (along === 'y') g.quadraticCurveTo(x + a, y + l / 2, x + b, y + l); else g.quadraticCurveTo(x + l / 2, y + a, x + l, y + b);
    g.stroke();
  }
  return surface(textureOf(canvas));
}

const grain = (colour, dark, light, along = 'x') => painted('wood', colour, dark, light, along);
const oak = ['#5c3a26', '#1d100e', '#a9784e'];
let wood = grain(...oak, 'y'), woodAcross = grain(...oak);
const planks = {
  brown: woodAcross,
  teal: grain('#1d6470', '#06232e', '#62b3ae'),
  cream: painted('wood', '#e3b978', '#9a6330', '#fff0c4', 'x', 220),
  dusk: grain('#2c5068', '#0b2030', '#7fa6b8'),
  amber: grain('#e09a38', '#94501a', '#ffe09a'),
  red: grain('#a03a26', '#3c0f0c', '#e08a5c'),
  green: grain('#3f7136', '#12301a', '#92bd6a'),
};
let stones = ['#67707a', '#59636f', '#7c7568'].map((c) => painted('trim', c, '#252d3a', '#b9b6a4', 'x'));
let shingles = ['#69302c', '#7c3a30', '#4c2629', '#5d3a34', '#453038', '#83443a'].map((c) => painted('wood', c, '#1a1020', '#b98476'));
const iron = new THREE.MeshStandardMaterial({ color: '#181a20', roughness: 0.5, metalness: 0.5 });
const flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.55) });

const softRound = (stops) => {
  const [canvas, g] = canvasOf(256), fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, colour] of stops) fade.addColorStop(at, `rgba(${colour})`);
  g.fillStyle = fade; g.fillRect(0, 0, 256, 256);
  return textureOf(canvas);
};
const haloPicture = softRound([[0, '255,196,96,.85'], [0.18, '255,160,60,.36'], [0.5, '255,130,40,.1'], [1, '255,120,30,0']]);

// ---- Pieces

/** The picture being built: its scene, in page pixels, x right and y up. */
let scene;

function add(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/** A hand-cut block: soft edges and a slight wobble. */
function block(w, h, d, material, x, y, z, { round = 4, turn = 0, wobble = 1, scale = 300 } = {}) {
  const geometry = new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 2.1, h / 2.1, d / 2.1));
  const p = geometry.attributes.position, uv = geometry.attributes.uv, k = between(0, 50), ox = random(), oy = random();
  const wave = (a, b, c) => Math.sin(a * 0.021 + c) * Math.cos(b * 0.017 + c * 2) * 2.2 + Math.sin(a * 0.07 + b * 0.05 + c) * 0.9;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i);
    uv.setXY(i, px / scale + ox, py / scale + oy);
    p.setXY(i, px + wave(px * 3, py, k) * wobble * 0.5, py + wave(py, px * 3, k + 9) * wobble * 0.6);
  }
  geometry.computeVertexNormals();
  const mesh = add(geometry, material, x, y, z);
  mesh.rotation.z = turn;
  return mesh;
}

function halo(x, y, size, opacity = 1) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloPicture, blending: THREE.AdditiveBlending, depthTest: false, transparent: true, opacity }));
  sprite.position.set(x, y, 60); sprite.scale.set(size, size, 1);
  scene.add(sprite);
}

function lantern(x, y, s, side, power = 1) {
  const bar = (w, h, d, dx, dy, z = 40) => add(new THREE.BoxGeometry(w * s, h * s, d * s), iron, x + dx * s, y + dy * s, z);
  bar(34, 4, 4, -side * 14, 32); bar(3, 12, 3, 0, 26); bar(20, 4, 18, 0, -17);
  add(new THREE.ConeGeometry(17 * s, 13 * s, 4), iron, x, y + 17 * s, 40).rotation.y = Math.PI / 4;
  const glass = add(new THREE.CylinderGeometry(11 * s, 8 * s, 25 * s, 4), flame, x, y - 2 * s, 40);
  glass.rotation.y = Math.PI / 4; glass.castShadow = false;
  for (const dx of [-9.5, 0, 9.5]) bar(2, 27, 2, dx, -2, 52);
  const light = new THREE.PointLight('#ffb266', 62000 * power * s, 560 * s, 1.9);
  light.position.set(x, y, 95);
  scene.add(light);
  halo(x, y, 124 * s, 0.95);
}

const leaf = new THREE.IcosahedronGeometry(1, 0);
const petal = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true, emissive: c, emissiveIntensity: 0.12 });
const greens = ['#2e5a2c', '#3f7434', '#1f4528', '#5a8a3a'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
let garden = ['#c8362c', '#e05a48', '#8a5cc4'].map(petal);
const wisteria = ['#8a5cc4', '#b48ae0'].map(petal);

/** A clump of leaves with a few flowers in it. */
function leaves(x, y, w, h, count, flowers = garden) {
  for (let i = 0; i < count; i++) {
    const a = between(0, 6.3), r = Math.sqrt(random()), flower = random() < 0.2, size = flower ? between(2.5, 4.5) : between(4, 9);
    const mesh = add(leaf, pick(flower ? flowers : greens), x + (Math.cos(a) * r * w) / 2, y + (Math.sin(a) * r * h) / 2, 34 + (flower ? 12 : between(-6, 9)));
    mesh.scale.set(size, size * between(0.6, 1), size * 0.7);
    mesh.rotation.set(between(0, 3), between(0, 3), between(0, 3));
  }
}

/** Overlapping shingles whose pattern repeats, narrowing to the ridge at each end. */
function roof(w, rows) {
  const across = 24, up = 21, each = REPEAT / across, base = 14;
  // A dark board behind, so no light shows between shingles.
  add(new THREE.BoxGeometry(w - 40, rows * up - 6, 6), shingles[2], w / 2, base + (rows * up) / 2, 0);
  for (let row = 0; row < rows; row++) {
    const inset = 5 + row * 7;
    for (let i = -1; i * each * 2 < w; i++) {
      reseed(row, (i + 12) % 12);
      const wide = each * 2, left = i * wide + (row % 2 ? each : 0), from = Math.max(left, inset), to = Math.min(left + wide, w - inset);
      const colour = pick(shingles), lift = between(-2, 2), z = between(-0.8, 0.8), turn = between(-0.05, 0.05), ox = random(), oy = random();
      if (to - from < 5) continue;
      const geometry = new RoundedBoxGeometry(to - from + 0.6, up * 1.9, 6, 2, 2.4), uv = geometry.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.13 + ox, uv.getY(k) * 0.17 + oy);
      add(geometry, colour, (from + to) / 2, base + row * up + up * 0.55 + lift, 34 + z).rotation.set(-0.33, 0, turn);
    }
  }
  const inset = 5 + rows * 7;
  for (let x = inset; x < w - inset - 4; x += 32) { reseed(99, Math.round(x / 32) % 9); block(Math.min(33, w - inset - x), 13, 16, shingles[2], x + 16, base + rows * up + 5, 44, { round: 5, turn: between(-0.03, 0.03) }); }
  reseed(5); block(w - 14, 11, 20, woodAcross, w / 2, 8, 24, { round: 3, wobble: 0 });
}

/** A wall's timber frame on its stone footing, with nothing in the middle. */
function frame(w, h) {
  for (const x of [16, w - 16]) { reseed(x); block(17, h - 8, 24, wood, x, h / 2, 12, { round: 4, wobble: 0.5 }); }
  const widths = [44, 62, 38, 54, 47, 43];
  for (let row = 0; row < 2; row++) {
    let x = row ? -26 : 0;
    for (let i = 0; x < w - 8; i++) {
      reseed(row, i % widths.length);
      const wide = widths[(i + row * 2) % widths.length], from = Math.max(x, 4), to = Math.min(x + wide, w - 4);
      if (to - from > 9) block(to - from - 2, 15, 30 + between(-3, 5), pick(stones), (from + to) / 2, 11 + row * 15, 18, { round: 6, scale: 130, turn: between(-0.02, 0.02), wobble: 0.7 });
      x += wide;
    }
  }
}

function plank(w, h, material) {
  block(w - 4, h - 4, 20, material, w / 2, h / 2, 62, { round: 7, wobble: 0.35 });
}

/** Boards held by iron straps at each end. */
function board(w, h, count) {
  for (let i = 0; i < count; i++) { reseed(i, 4); block(w - 6 + between(-4, 4), h / count - 1, 22, woodAcross, w / 2 + between(-1, 1), (h / count) * (i + 0.5), 0, { round: 5, wobble: 0.5 }); }
  for (const x of [20, w - 20]) block(11, h - 2, 28, iron, x, h / 2, 3, { round: 3, wobble: 0 });
}

async function title(w, h) {
  const x = 34, y = 26, bw = w - 68, bh = h - 52;
  for (let i = 0; i < 5; i++) block(bw + between(-10, 8), bh / 5 - 1, 22, woodAcross, w / 2 + between(-3, 3), y + (bh / 5) * (i + 0.5), 0, { round: 5, turn: between(-0.006, 0.006) });
  for (const e of [-1, 1]) block(14, bh + 12, 28, iron, w / 2 + e * (bw / 2 - 26), h / 2, 3, { round: 3 });
  const font = opentype.parse(await (await fetch('./sansita-800.woff')).arrayBuffer());
  const outline = new THREE.ShapePath();
  for (const c of font.getPath('Pullman Live', 0, 0, bw * 0.136).commands) {
    if (c.type === 'M') outline.moveTo(c.x, -c.y);
    else if (c.type === 'L') outline.lineTo(c.x, -c.y);
    else if (c.type === 'C') outline.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
    else if (c.type === 'Q') outline.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
  }
  const one = outline.toShapes(true), other = outline.toShapes(false);
  const letters = new THREE.ExtrudeGeometry(one.length >= 10 ? one : other, { depth: 13, bevelEnabled: true, bevelSize: 1.8, bevelThickness: 3, bevelSegments: 2, curveSegments: 10 });
  letters.center();
  const uv = letters.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 300, uv.getY(i) / 300);
  add(letters, surface(planks.cream.map, { emissive: '#ff9a35', emissiveIntensity: 0.13 }), w / 2, h / 2, 23);
  lantern(x + bw - 8, h / 2, 1.1, 1, 0.9); lantern(x + 8, h / 2, 1.1, -1, 0.9);
  leaves(x + bw * 0.12, y + 6, bw * 0.2, 30, 90); leaves(x + bw * 0.9, y + bh - 2, bw * 0.14, 27, 60);
}

function chain(w, h) {
  for (let i = -1; i < 4; i++) { const link = add(new THREE.TorusGeometry(6, 2, 6, 14), iron, w / 2, i * (h / 2), 4); link.rotation.y = i % 2 ? 1.3 : 0; link.scale.y = 1.3; }
}

async function vehicle(kind, w) {
  const taxi = kind === 'taxi', shapes = taxi ? { rest: await loadCarModel('taxi') } : buildBus();
  const model = new THREE.Group();
  for (const [part, geometry] of Object.entries(shapes)) model.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, color: part === 'livery' ? '#c8402a' : '#fff', roughness: 0.55 })));
  standOnStones(model, w, taxi ? 222 : 262, taxi ? -0.85 : Math.PI - 0.95, taxi ? 32 : 30, 60);
}

/** Turns a vehicle to show its side, lights it like a lamp would, and stands it on a row of stones. */
function standOnStones(model, w, length, turn, y, lampSide) {
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  model.scale.setScalar(length / size.z);
  model.rotation.y = turn;
  const tilted = new THREE.Group();
  tilted.add(model); tilted.rotation.x = 0.24; tilted.position.set(w / 2, y, 190);
  scene.add(tilted);
  const light = new THREE.PointLight('#ffe2b0', 28000, 420, 1.7);
  light.position.set(w / 2 + lampSide, 160, 330);
  scene.add(light);
  for (let i = 0; i < 9; i++) block(27, 15, 60, pick(stones), w / 2 + (i - 4) * 26, 10, 22, { round: 6, scale: 130, turn: between(-0.04, 0.04) });
}

/** The Cook, ladle up, with two lentils either side (src/invasion), on the same stones as the bus and the taxi. */
async function fighters(w) {
  const cast = castFrom((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/invasion/cast.glb')).scene);
  const stand = (name, pose, x, y, tall, turn, z = 60) => {
    const rig = new Rig(cast.get(name));
    rig.pose(pose);
    rig.group.scale.setScalar(tall);
    rig.group.position.set(x, y, z); rig.group.rotation.set(0.12, turn, 0);
    scene.add(rig.group);
  };
  const roly = (act, t, id) => rolyPose({ act, t, id, lasts: 0.8, kind: 'roly', heading: 0, vx: 0, vz: 0, rolled: 0, tangled: false }, 0.4).pose;
  stand('cook', cookPose({ kind: 'cook', act: 'cheer', t: 0.3, swing: 0, vx: 0, vz: 0, y: 0, vy: 0, landed: 9, hearts: 5, safe: 0 }, 0.35, 0, 0).pose, w / 2, 14, 68, 0.25, 120);
  stand('roly', roly('walk', 0.3, 1), w / 2 - 78, 19, 62, 0.55, 90);
  stand('roly', roly('walk', 0.5, 2), w / 2 + 80, 19, 56, -0.6, 90);
  const light = new THREE.PointLight('#ffe2b0', 28000, 420, 1.7);
  light.position.set(w / 2 + 60, 160, 330);
  scene.add(light);
  for (let i = 0; i < 9; i++) block(27, 15, 60, pick(stones), w / 2 + (i - 4) * 26, 10, 22, { round: 6, scale: 130, turn: between(-0.04, 0.04) });
}

/** The bus you drive, in its cougar painting (src/transit/busWrap.ts). */
async function cougarBus(w) {
  const painting = await paintWrap(2048), model = new THREE.Group();
  for (const mesh of buildDrivenBus('cougar').children) {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: !!mesh.geometry.attributes.color, color: mesh.material.color, roughness: 0.5 });
    wearWrap(paint, painting, true, true);
    model.add(new THREE.Mesh(mesh.geometry, paint));
  }
  standOnStones(model, w, 262, -0.95, 30, -60);
}

/** What each kind of place has on its sign, drawn on a 100 by 100 square, in the order of PLACE_CATEGORIES. */
const EMBLEMS = [
  // A steaming cup.
  (g) => { g.fill(new Path2D('M20 46h50v12a25 25 0 0 1-50 0zM16 86h58v7H16z')); g.lineWidth = 8; g.stroke(new Path2D('M70 52h7a9 9 0 0 1 0 19h-9M34 36q-7-9 0-17t0-14M54 36q-7-9 0-17t0-14')); },
  // An apple.
  (g) => { g.fill(new Path2D('M50 36c-9-8-33-7-33 19 0 23 17 39 26 39 4 0 5-2 7-2s3 2 7 2c9 0 26-16 26-39 0-26-24-27-33-19z')); g.fill(new Path2D('M50 28c0-14 10-22 24-22 0 14-10 22-24 22z')); g.lineWidth = 7; g.stroke(new Path2D('M50 36q0-12-8-19')); },
  // A star.
  (g) => g.fill(new Path2D('M50 5l13.5 28.5 31.5 4-23 21.5 6 31L50 75 22 90l6-31L5 37.500l31.500-4z'.replace(/(\.\d)00/g, '$1'))),
  // A service bell.
  (g) => { g.fill(new Path2D('M14 70a36 36 0 0 1 72 0zM8 77h84v12H8z')); g.beginPath(); g.arc(50, 26, 8, 0, 7); g.fill(); },
  // A shopping bag.
  (g) => { g.fill(new Path2D('M18 34h64l7 58H11z')); g.lineWidth = 8; g.stroke(new Path2D('M34 40V27a16 16 0 0 1 32 0v13')); },
];

/** A shop sign on a post: a painted board in its category's colour under a little shingle roof. */
function shopSign(x, colour, emblem) {
  const face = painted('wood', colour, '#30180c', '#fff3d0', 'x', 60), g = face.map.image.getContext('2d');
  g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
  g.translate(46, 40); g.scale(4.2, 4.2);
  // A dark edge under the cream keeps the emblem clear when it's tiny.
  g.fillStyle = g.strokeStyle = 'rgba(45, 18, 6, 0.75)'; g.save(); g.translate(2, 5); emblem(g); g.restore();
  g.fillStyle = g.strokeStyle = '#fff4d6'; emblem(g);
  block(10, 62, 12, wood, x, 31, 0, { round: 3 });
  block(100, 90, 14, wood, x, 96, 6, { round: 9, wobble: 0.5 });
  add(new THREE.PlaneGeometry(83, 74), new THREE.MeshStandardMaterial({ map: face.map, roughness: 0.8 }), x, 95, 15);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const mesh = block(17, 15, 20, pick(shingles), x + side * (6 + i * 10.6), 155 - i * 4.6, 18 + i * 0.5, { round: 4 });
    mesh.rotation.z = -side * 0.4;
  }
}

/** Lime plaster: soft patches that wrap round the edges, so it repeats without a seam. */
function plaster() {
  const n = 512, [canvas, g] = canvasOf(n);
  g.fillStyle = '#ecd3a6'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 330; i++) {
    g.globalAlpha = between(0.04, 0.13); g.fillStyle = pick(['#fff3d6', '#d0a873', '#dfbf8f', '#c69e70', '#f7e4bd']);
    const x = between(0, n), y = between(0, n), size = between(14, 58), flat = between(0.25, 0.6), turn = between(0, 3);
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { g.beginPath(); g.ellipse(x + dx, y + dy, size, size * flat, turn, 0, 7); g.fill(); }
  }
  return canvas.toDataURL('image/webp', 0.8);
}

// ---- Game day, for the start screen (docs/decisions/0209-game-day-start-screen.md)

const cloth = (c) => new THREE.MeshStandardMaterial({ map: painted('trim', c, '#30080f', '#fff0e0', 'y', 60).map, roughness: 0.95, side: THREE.DoubleSide });
/** A string of cloth pennants, sagging between its ends. */
function bunting(w, h, colours) {
  const mats = colours.map(cloth), sag = (x) => h - 8 - Math.sin((x / w) * Math.PI) * (h * 0.36), n = Math.round(w / 46);
  for (let x = 0; x < w; x += 8) { const m = add(new THREE.CylinderGeometry(1.4, 1.4, 9, 5), woodAcross, x + 4, sag(x + 4), 6); m.rotation.z = Math.PI / 2 + Math.atan2(sag(x + 8) - sag(x), 8); }
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n), t = Math.atan2(sag(x + 4) - sag(x - 4), 8), shape = new THREE.Shape([[-17, 0], [17, 0], [between(-2, 2), -42]].map((p) => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 1 }), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 160 + i * 0.3, uv.getY(k) / 160);
    const m = add(g, mats[i % mats.length], x, sag(x), 8); m.rotation.set(between(-0.25, 0.1), between(-0.4, 0.4), t + between(-0.05, 0.05));
  }
}

const PLAIN = { wood, woodAcross, stones, shingles, garden };
const crimsonWood = grain('#701626', '#2a040b', '#b04a58');
const GAME_DAY = {
  wood: grain('#4a4f55', '#16191d', '#8f989e', 'y'), woodAcross,
  stones: ['#7d868c', '#6b757c', '#939a9e'].map((c) => painted('trim', c, '#252d3a', '#d5d8d8', 'x')),
  shingles: ['#6e1726', '#7e1c2d', '#5a111e', '#741828', '#4e0f1a', '#8a2536'].map((c) => painted('wood', c, '#2a060e', '#e08a92')),
  garden: ['#b3263c', '#e9e4dc', '#9aa3a8'].map(petal),
};
const paintIn = (colours) => { ({ wood, woodAcross, stones, shingles, garden } = colours); };
/** Builds a piece in crimson and gray, then puts the everyday colours back. */
const gameDay = (build, extra) => async () => { paintIn({ ...GAME_DAY, ...extra }); await build(); paintIn(PLAIN); };

// ---- Drawing

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(SHARP);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

async function draw(w, h, build, warmth = 0.35) {
  scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, w, h, 0, -1000, 1000);
  camera.position.z = 500;
  scene.add(new THREE.HemisphereLight('#6f9fe0', '#2c2a48', 1.15), new THREE.AmbientLight('#ffb266', warmth));
  const key = new THREE.DirectionalLight('#ffe6c4', 1.7);
  key.position.set(w / 2 - 170, h / 2 + 420, 760); key.target.position.set(w / 2, h / 2, 0); key.castShadow = true;
  const reach = Math.max(w, h);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 2000 });
  key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 4; key.shadow.bias = -0.0015; key.shadow.normalBias = 1;
  scene.add(key, key.target);
  await build();
  renderer.setSize(w, h);
  renderer.render(scene, camera);
  key.shadow.dispose();
  return renderer.domElement.toDataURL('image/webp', 0.86);
}

/** A roof, frame or board is drawn as one repeat of its middle with an end on each side. */
const END = 48;
const pieces = {
  roof: () => draw(REPEAT + 2 * END, 88, () => roof(REPEAT + 2 * END, 3), 1),
  frame: () => draw(REPEAT + 2 * END, 160, () => frame(REPEAT + 2 * END, 160), 0.7),
  board: () => draw(300, 96, () => board(300, 96, 3), 0.5),
  title: () => draw(800, 220, () => title(800, 220), 0),
  chain: () => draw(20, 24, () => chain(20, 24)),
  'lantern-left': () => draw(128, 128, () => lantern(66, 60, 1, -1), 0),
  'lantern-right': () => draw(128, 128, () => lantern(62, 60, 1, 1), 0),
  'flowers-left': () => draw(96, 66, () => leaves(46, 31, 72, 46, 110), 1.2),
  'flowers-right': () => draw(96, 66, () => leaves(48, 29, 66, 42, 95), 1.2),
  ivy: () => draw(44, 210, () => { for (let i = 0; i < 15; i++) leaves(22 + Math.sin(i) * 6, 14 + i * 12.5, 25 - i * 0.8, 20, 9, wisteria); }, 1.2),
  bunting: () => draw(760, 96, () => bunting(760, 96, ['#a11c33', '#eae3d6', '#6b757c']), 0.9),
  bus: () => draw(260, 150, () => vehicle('bus', 260)),
  taxi: () => draw(260, 150, () => vehicle('taxi', 260)),
  plaster: async () => plaster(),
  // The signs over the map's shops (src/places.ts), side by side.
  'shop-signs': () => draw(120 * EMBLEMS.length, 176, () => EMBLEMS.forEach((emblem, i) => shopSign(60 + i * 120, PLACE_CATEGORIES[i].colour, emblem)), 1.1),
  ...Object.fromEntries(Object.entries(planks).map(([name, material]) => [`plank-${name}`, () => draw(200, 44, () => plank(200, 44, material), 0.9)])),
  // The small icons in the words and buttons, all on one sheet.
  icons: async () => iconSheet(),
  // The start screen's, in crimson and gray.
  'home-roof': () => draw(REPEAT + 2 * END, 88, gameDay(() => roof(REPEAT + 2 * END, 3)), 1),
  'home-frame': () => draw(REPEAT + 2 * END, 160, gameDay(() => frame(REPEAT + 2 * END, 160)), 0.8),
  'home-title': () => draw(800, 220, gameDay(() => title(800, 220), { woodAcross: crimsonWood }), 0.25),
  'home-flowers': () => draw(96, 66, gameDay(() => leaves(48, 33, 73, 46, 110)), 1.2),
  'home-bus': () => draw(260, 150, gameDay(() => cougarBus(260))),
  'home-fight': () => draw(260, 150, gameDay(() => fighters(260))),
};

const art = {};
for (const [index, [name, paint]] of Object.entries(pieces).entries()) {
  reseed(index, 21);
  art[name] = await paint();
  const figure = document.createElement('figure'), image = new Image(), link = document.createElement('a');
  image.src = link.href = art[name]; link.download = link.textContent = `${name}.webp`;
  figure.append(image, link);
  document.getElementById('pieces').append(figure);
}
window.menuArt = art;
