import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../random';
import { patchShader } from '../shaderPatch';
import type { Ground } from './effects';
import type { Arena } from './fight';

/**
 * Main Street got up for a lentil festival, which is what the lentils have come to spoil: chalk
 * pictures and straw on the road, and bunting and little lights along both kerbs.
 * On Monroe Street it's derby day instead: a chalked track from START to FINISH, down the hill.
 * On the lawn at Bryan Hall it's the student clubs' fair: bunting in crimson and gray, and the grass left be.
 * At Reaney Park the lentils' colours go round the lawn, and the grass is left be there too.
 */
export type Occasion = 'lentils' | 'derby' | 'fair' | 'park';
/** How much of the road is chalked, and how far out the poles stand (metres each side). */
const ROAD: Record<Occasion, number> = { lentils: 5.7, derby: 3.4, fair: 0, park: 0 }, POLES: Record<Occasion, number> = { lentils: 6.75, derby: 5.9, fair: 8.9, park: 8.9 };
const ROAD_HALF = ROAD.lentils;
const POLE_HEIGHT = 3.5, POLE_EVERY = 13;
const FLAGS = ['#e2433a', '#ffc23a', '#2f9aa0', '#fff3dc', '#7fb23f'];
const FAIR = ['#a6192e', '#fff3dc', '#7d8186'];
const CHALK = ['#fff6e0', '#ffd257', '#ff9a5c', '#8fd6d2', '#f2a0b5', '#b9dc7a'];

/** `heroAway` is how far the hero is from the camera: what hangs between the two is seen through. */
export interface Festival { heroAway: { value: number }; group: THREE.Group; poles: { x: number; z: number; r: number }[]; /** Sets the pole here quivering, if there is one. */ strike: (x: number, z: number) => void; update: (dt: number) => void }

export function buildFestival(arena: Arena, ground: Ground, phone: boolean, occasion: Occasion = 'lentils'): Festival {
  const group = new THREE.Group(), random = seededRandom(822);
  group.name = 'festival';
  const spot = (l: number, w: number) => ({ x: arena.x + l * arena.alongX - w * arena.alongZ, z: arena.z + l * arena.alongZ + w * arena.alongX });
  const poles = [-1, 1].flatMap((side) => [-1.5, -0.5, 0.5, 1.5].map((i) => ({ ...spot(i * POLE_EVERY, side * POLES[occasion]), r: 0.12, l: i * POLE_EVERY, side })));
  const heroAway = { value: 9 }, posts = standing(poles, ground), upright = [posts, ...hung(poles, ground, occasion === 'fair' ? FAIR : FLAGS)];
  for (const o of upright) seeThrough((o as THREE.Mesh).material as THREE.Material, heroAway);
  if (ROAD[occasion]) group.add(road(arena, ground, spot, phone, random, occasion));
  group.add(...upright);
  group.traverse((o) => { o.raycast = () => {}; });
  const struck = new Map<number, number>(), tilt = new THREE.Matrix4(), foot = new THREE.Matrix4(), back = new THREE.Matrix4();
  return {
    group, poles, heroAway,
    strike: (x, z) => { const i = poles.findIndex((p) => Math.hypot(p.x - x, p.z - z) < 1.1); if (i >= 0) struck.set(i, 0); },
    update: (dt) => {
      for (const [i, t] of struck) {
        const now = t + dt, done = now > 1.2, p = poles[i], y = ground(p.x, p.z), lean = done ? 0 : 0.13 * Math.exp(-now * 4) * Math.sin(now * 38);
        // It rocks about its foot.
        posts.setMatrixAt(i, tilt.makeRotationFromEuler(new THREE.Euler(lean, 0, lean * 0.7)).premultiply(foot.makeTranslation(p.x, y, p.z)).multiply(back.makeTranslation(0, POLE_HEIGHT / 2, 0)));
        posts.instanceMatrix.needsUpdate = true;
        if (done) struck.delete(i); else struck.set(i, now);
      }
    },
  };
}

/** Bunting between the camera and the hero thins out to almost nothing, in a circle round them. */
function seeThrough(material: THREE.Material, heroAway: { value: number }): void {
  patchShader(material, 'see-through', (shader) => {
    shader.uniforms.uHeroAway = heroAway;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFromEye;').replace('#include <project_vertex>', '#include <project_vertex>\nvFromEye = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFromEye;\nuniform float uHeroAway;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float inFront = 1.0 - smoothstep(uHeroAway - 2.0, uHeroAway - 0.8, -vFromEye.z);
      float aside = length(vFromEye.xy) / max(0.1, -vFromEye.z);
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < 0.94 * inFront * (1.0 - smoothstep(0.2, 0.42, aside))) discard;`);
  });
}

/** The chalk and straw, laid over the road's own slopes. */
function road(arena: Arena, ground: Ground, spot: (l: number, w: number) => { x: number; z: number }, phone: boolean, random: () => number, occasion: Occasion): THREE.Mesh {
  const long = 56, wide = 16, length = arena.halfLength * 2 + 1, shape = new THREE.PlaneGeometry(1, 1, long, wide), p = shape.getAttribute('position'), uv = shape.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const at = spot((uv.getX(i) - 0.5) * length, (uv.getY(i) - 0.5) * 2 * ROAD[occasion]);
    p.setXYZ(i, at.x, ground(at.x, at.z) + 0.022, at.z);
  }
  shape.computeVertexNormals();
  // Whichever way round the corners fell, the road faces up.
  const n = shape.getAttribute('normal');
  if (n.getY(0) < 0) { shape.setIndex([...shape.index!.array].reverse()); shape.computeVertexNormals(); }
  const mesh = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ map: (occasion === 'derby' ? derbyPicture : chalkPicture)(length, phone ? 26 : 48, random), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** Drawn with u along the street and v across it, `scale` pixels to the metre. */
function chalkPicture(length: number, scale: number, random: () => number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(length * scale);
  canvas.height = Math.round(ROAD_HALF * 2 * scale);
  const pen = canvas.getContext('2d')!;
  pen.lineCap = pen.lineJoin = 'round';
  pen.scale(scale, scale);
  pen.translate(length / 2, ROAD_HALF);
  // Up the picture is on up the street, the way the camera looks.
  pen.rotate(Math.PI / 2);
  pen.scale(-1, 1);
  // Now x runs across the street and y back towards the camera.
  const line = (colour: string, width: number, draw: () => void) => { pen.strokeStyle = colour; pen.lineWidth = width; pen.beginPath(); draw(); pen.stroke(); };
  const lentil = (x: number, y: number, r: number, colour: string) => {
    pen.fillStyle = colour; pen.globalAlpha = 0.6; pen.beginPath(); pen.ellipse(x, y, r, r * 0.86, 0.2, 0, 7); pen.fill(); pen.globalAlpha = 0.85;
    line(colour, r * 0.12, () => pen.ellipse(x, y, r, r * 0.86, 0.2, 0, 7));
    line('#fff6e0', r * 0.1, () => { pen.arc(x - r * 0.3, y - r * 0.15, r * 0.07, 0, 7); pen.moveTo(x + r * 0.37, y - r * 0.15); pen.arc(x + r * 0.3, y - r * 0.15, r * 0.07, 0, 7); pen.moveTo(x + r * 0.4, y + r * 0.2); pen.arc(x, y + r * 0.15, r * 0.4, 0.1, Math.PI - 0.1); });
  };
  const wheat = (x: number, y: number, turn: number, size: number) => {
    pen.save(); pen.translate(x, y); pen.rotate(turn); pen.scale(size, size);
    line('#ffd257', 0.07, () => { pen.moveTo(0, 0.9); pen.quadraticCurveTo(0.12, 0, 0, -0.7); });
    pen.fillStyle = '#ffd257';
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(s * 0.13, -0.75 + i * 0.17, 0.07, 0.15, s * 0.5, 0, 7); pen.fill(); }
    pen.restore();
  };
  // Warm dust over all of it, trodden in by a day of dancing.
  pen.fillStyle = '#d9a066';
  for (let i = 0; i < 260; i++) { pen.globalAlpha = 0.014; pen.beginPath(); pen.ellipse((random() - 0.5) * ROAD_HALF * 1.7, (random() - 0.5) * length, 0.6 + random() * 1.6, 1 + random() * 3.4, random() * 3, 0, 7); pen.fill(); }
  pen.globalAlpha = 0.85;
  // The middle: a sun of petals and wheat.
  for (const [r, count, size, colour] of [[3.9, 26, 0.42, CHALK[2]], [2.85, 18, 0.42, CHALK[3]], [1.75, 12, 0.36, CHALK[4]]] as [number, number, number, string][]) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pen.save(); pen.rotate(a); pen.fillStyle = colour; pen.globalAlpha = 0.72; pen.beginPath(); pen.ellipse(0, -r, size * 0.52, size, 0, 0, 7); pen.fill(); pen.globalAlpha = 0.85; line(CHALK[0], 0.045, () => pen.ellipse(0, -r, size * 0.52, size, 0, 0, 7)); pen.restore();
    }
    line(CHALK[0], 0.07, () => pen.arc(0, 0, r - size - 0.08, 0, 7));
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; wheat(Math.sin(a) * 4.95, -Math.cos(a) * 4.95, a, 0.62); }
  lentil(0, 0, 0.95, '#ffd257');
  // Words across the road, read as you come up it.
  pen.textAlign = 'center';
  pen.font = '800 1.7px Sansita, sans-serif';
  for (const [text, y] of [['LENTIL FEST', 10.3], ['FREE CHILI', -8.9]] as const) {
    pen.fillStyle = CHALK[2]; pen.globalAlpha = 0.75; pen.fillText(text, 0.09, y + 0.09); pen.fillStyle = CHALK[0]; pen.globalAlpha = 0.95; pen.fillText(text, 0, y);
    line(CHALK[1], 0.09, () => { for (let x = -4.4; x <= 4.4; x += 0.2) pen[x === -4.4 ? 'moveTo' : 'lineTo'](x, y + 0.55 + 0.13 * Math.sin(x * 4)); });
  }
  // Children's own: lentils, flowers and a hopscotch.
  for (const [x, y, r, c] of [[-3.7, 14.2, 0.62, 1], [-2.1, 14.9, 0.42, 5], [3.4, 13.6, 0.75, 2], [-3.6, -12.4, 0.7, 5], [2.4, -13.4, 0.55, 1], [3.9, -14.8, 0.4, 2], [-4.2, 7, 0.4, 4], [4.4, -5.9, 0.42, 1]]) lentil(x, y, r, CHALK[c]);
  for (let i = 0; i < 9; i++) {
    const x = (random() - 0.5) * 9.5, y = (random() < 0.5 ? -1 : 1) * (15.5 + random() * 4.5), c = CHALK[1 + Math.floor(random() * 5)];
    line(c, 0.09, () => { for (let k = 0; k < 6; k++) { const a = k * 1.047; pen.moveTo(x, y); pen.quadraticCurveTo(x + Math.cos(a - 0.5) * 0.5, y + Math.sin(a - 0.5) * 0.5, x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5); } });
  }
  line(CHALK[0], 0.06, () => { for (const [x, y] of [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4]]) pen.rect(x * 0.62 + 0.4, 17.6 - y * 0.62, 0.62, 0.62); });
  // Chalk is gritty and scuffed: rub it away in specks and smears.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (length * ROAD_HALF * 2) * 26; i++) { pen.globalAlpha = 0.25 + random() * 0.6; const s = 0.015 + random() * 0.04; pen.fillRect((random() - 0.5) * ROAD_HALF * 2, (random() - 0.5) * length, s, s * (1 + random() * 2)); }
  for (let i = 0; i < 60; i++) { pen.globalAlpha = 0.1 + random() * 0.25; const x = (random() - 0.5) * ROAD_HALF * 2, y = (random() - 0.5) * length; line('#000', 0.12 + random() * 0.45, () => { pen.moveTo(x, y); pen.lineTo(x + (random() - 0.5) * 2, y + (random() - 0.5) * 3); }); }
  pen.globalCompositeOperation = 'source-over';
  // Straw blown about, thickest by the bales, and dropped petals of confetti.
  for (let i = 0; i < 1500; i++) {
    const far = random() ** 0.45, x = (random() - 0.5) * ROAD_HALF * 1.96, y = (random() < 0.5 ? -1 : 1) * far * length * 0.495, a = random() * 7, s = 0.1 + random() * 0.17;
    pen.globalAlpha = 0.75;
    line(['#f2c14a', '#d99a2b', '#ffe08a'][i % 3], 0.022, () => { pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); });
  }
  for (let i = 0; i < 420; i++) { pen.globalAlpha = 0.9; pen.fillStyle = FLAGS[i % 5]; const side = random() < 0.5 ? -1 : 1; pen.fillRect(side * (ROAD_HALF - 0.1 - random() ** 2 * 4), (random() - 0.5) * length, 0.06, 0.045); }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** Derby day: chequers, arrows down the hill and lanes, with u along the street and v across it. */
function derbyPicture(length: number, scale: number, random: () => number): THREE.CanvasTexture {
  const half = ROAD.derby, canvas = document.createElement('canvas');
  canvas.width = Math.round(length * scale);
  canvas.height = Math.round(half * 2 * scale);
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  pen.translate(length / 2, half);
  pen.rotate(Math.PI / 2);
  pen.scale(-1, 1);
  pen.lineCap = pen.lineJoin = 'round';
  // x runs across the road and y back up the hill. The start's at the top.
  const chequers = (y: number, rows: number) => { const s = half / 6; for (let r = 0; r < rows; r++) for (let c = 0; c < 12; c++) { pen.globalAlpha = 0.85; pen.fillStyle = (r + c) % 2 ? '#fff6e0' : '#4a2f3a'; pen.fillRect(-half + c * s, y + r * s, s, s); } };
  chequers(16.4, 2);
  chequers(-18.6, 3);
  pen.textAlign = 'center';
  pen.font = '800 1.7px Sansita, sans-serif';
  for (const [text, y] of [['START', 15.6], ['DERBY', 3.6], ['DAY', 5.3], ['FINISH', -14.9]] as const) { pen.globalAlpha = 0.75; pen.fillStyle = CHALK[2]; pen.fillText(text, 0.09, y + 0.09); pen.globalAlpha = 0.95; pen.fillStyle = CHALK[0]; pen.fillText(text, 0, y); }
  // Arrows down the hill, warmer as they go.
  ([['#8fd6d2', 12.2], ['#b9dc7a', 8.4], ['#ffd257', 0.2], ['#ff9a5c', -4.6], ['#f2805a', -9.4]] as const).forEach(([colour, y]) => {
    pen.strokeStyle = colour; pen.lineWidth = 0.42; pen.globalAlpha = 0.8;
    for (const k of [0, 0.9]) { pen.beginPath(); pen.moveTo(-1.5, y + 1.1 - k); pen.lineTo(0, y - k); pen.lineTo(1.5, y + 1.1 - k); pen.stroke(); }
  });
  pen.strokeStyle = CHALK[0]; pen.lineWidth = 0.1; pen.globalAlpha = 0.8;
  for (const x of [-2.6, 2.6]) { pen.beginPath(); for (let y = 16; y >= -15; y -= 0.5) pen[y === 16 ? 'moveTo' : 'lineTo'](x + 0.06 * Math.sin(y * 1.7), y); pen.stroke(); }
  // Rubbed and scuffed, then straw and petals blown over it.
  pen.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < length * half * 50; i++) { pen.globalAlpha = 0.25 + random() * 0.6; const s = 0.015 + random() * 0.04; pen.fillRect((random() - 0.5) * half * 2, (random() - 0.5) * length, s, s * (1 + random() * 2)); }
  pen.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 800; i++) {
    const x = (random() - 0.5) * half * 1.96, y = (random() - 0.5) * length * 0.98, a = random() * 7, s = 0.1 + random() * 0.17;
    pen.globalAlpha = 0.75; pen.strokeStyle = ['#f2c14a', '#d99a2b', '#ffe08a'][i % 3]; pen.lineWidth = 0.022; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); pen.stroke();
    if (i % 3 === 0) { pen.fillStyle = FLAGS[i % 5]; pen.fillRect(x + 0.4, y, 0.06, 0.045); }
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** Candy-striped poles with a gold ball on top. */
function standing(poles: { x: number; z: number }[], ground: Ground): THREE.InstancedMesh {
  const post = new THREE.CylinderGeometry(0.05, 0.06, POLE_HEIGHT, 8, 28).toNonIndexed(), ball = new THREE.SphereGeometry(0.11, 10, 8).toNonIndexed().translate(0, POLE_HEIGHT / 2 + 0.07, 0), foot = new THREE.CylinderGeometry(0.2, 0.26, 0.16, 12).toNonIndexed().translate(0, -POLE_HEIGHT / 2 + 0.08, 0);
  const paint = (shape: THREE.BufferGeometry, pick: (i: number) => string) => {
    const colour = new Float32Array(shape.getAttribute('position').count * 3), c = new THREE.Color();
    for (let i = 0; i < colour.length / 3; i++) c.set(pick(i)).toArray(colour, i * 3);
    return shape.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  };
  const at = post.getAttribute('position');
  paint(post, (i) => { const k = i - (i % 3), y = (at.getY(k) + at.getY(k + 1) + at.getY(k + 2)) / 3, x = (at.getX(k) + at.getX(k + 1) + at.getX(k + 2)) / 3, z = (at.getZ(k) + at.getZ(k + 1) + at.getZ(k + 2)) / 3; return Math.floor((y * 1.7 + Math.atan2(z, x) / Math.PI) * 2) % 2 ? '#e2433a' : '#fff3dc'; });
  paint(ball, () => '#ffc23a');
  paint(foot, () => '#6b4326');
  const mesh = new THREE.InstancedMesh(mergeGeometries([post, ball, foot]), new THREE.MeshLambertMaterial({ vertexColors: true }), poles.length);
  poles.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, ground(p.x, p.z) + POLE_HEIGHT / 2, p.z)));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** The string from pole to pole: flags, and a warm bulb between each. */
function hung(poles: { x: number; z: number; l: number; side: number }[], ground: Ground, colours: readonly string[]): THREE.Object3D[] {
  const flags: THREE.Matrix4[] = [], bulbs: THREE.Matrix4[] = [], cord: THREE.Vector3[] = [], up = new THREE.Vector3(0, 1, 0);
  const join = (a: (typeof poles)[number], b: (typeof poles)[number]) => {
    const from = new THREE.Vector3(a.x, ground(a.x, a.z) + POLE_HEIGHT, a.z), to = new THREE.Vector3(b.x, ground(b.x, b.z) + POLE_HEIGHT, b.z), long = from.distanceTo(to), count = Math.round(long / 0.62), sag = 0.055 * long;
    const at = (u: number) => from.clone().lerp(to, u).add(new THREE.Vector3(0, -4 * sag * u * (1 - u), 0)), turn = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-(to.z - from.z), to.x - from.x));
    for (let i = 0; i < count; i++) {
      cord.push(at(i / count), at((i + 1) / count));
      flags.push(new THREE.Matrix4().compose(at((i + 0.5) / count), turn, new THREE.Vector3(1, 1, 1)));
      if (i) bulbs.push(new THREE.Matrix4().setPosition(at(i / count).add(new THREE.Vector3(0, -0.07, 0))));
    }
  };
  for (const side of [-1, 1]) {
    const row = poles.filter((p) => p.side === side);
    for (let i = 0; i + 1 < row.length; i++) join(row[i], row[i + 1]);
  }
  // And across the far end, over the bales.
  const end = Math.max(...poles.map((p) => p.l)), [a, b] = poles.filter((p) => p.l === end);
  join(a, b);
  const flag = new THREE.BufferGeometry();
  flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.21, 0, 0, 0.21, 0, 0, 0, -0.46, 0.05], 3));
  flag.computeVertexNormals();
  const flagMesh = new THREE.InstancedMesh(flag, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), flags.length), bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffe6a3' }), bulbs.length), c = new THREE.Color();
  flags.forEach((m, i) => { flagMesh.setMatrixAt(i, m); flagMesh.setColorAt(i, c.set(colours[i % colours.length])); });
  bulbs.forEach((m, i) => bulbMesh.setMatrixAt(i, m));
  flagMesh.castShadow = true;
  flagMesh.frustumCulled = bulbMesh.frustumCulled = false;
  return [flagMesh, bulbMesh, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cord), new THREE.LineBasicMaterial({ color: '#4a2f1c' }))];
}
