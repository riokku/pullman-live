import * as THREE from 'three';
import { seededRandom } from '../random';

/** Tag height as a share of the view's height (about 26 pixels on a laptop screen). */
const TAG_HEIGHT = 0.032;
/** The tag's picture is drawn this tall, so it stays crisp on phones' finer screens. */
const PICTURE_HEIGHT = 96;
const FRAME = 11;
const LETTERING = '800 64px "Alegreya Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Whether writing on a route's colour should be dark: yes on light ones (Paradise's bright green, Lentil's, Silver). */
export function needsDarkLettering(colour: string): boolean {
  const c = new THREE.Color(colour);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.4;
}

/** A little wooden tag, e.g. "4 min": a board painted in the route's colour, in a dark timber frame. */
export function arrivalTag(text: string, colour: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
  tag.center.set(0.5, 0);
  tag.renderOrder = 3;
  const draw = () => {
    drawTag(canvas, text, colour);
    tag.scale.set((TAG_HEIGHT * canvas.width) / canvas.height, TAG_HEIGHT, 1);
  };
  draw();
  if (!document.fonts.check(LETTERING, text)) {
    // Shown in a standard font until the lettering arrives, then drawn again (at its new width, so as a new picture).
    document.fonts.load(LETTERING, text).then((faces) => {
      if (!faces.length) return;
      draw();
      texture.dispose();
      texture.needsUpdate = true;
    }, () => undefined);
  }
  return tag;
}

function drawTag(canvas: HTMLCanvasElement, text: string, colour: string): void {
  const g = canvas.getContext('2d')!;
  g.font = LETTERING;
  const width = Math.ceil(g.measureText(text).width) + 2 * FRAME + 36, height = PICTURE_HEIGHT;
  canvas.width = width;
  canvas.height = height;

  const timber = g.createLinearGradient(0, 0, 0, height);
  timber.addColorStop(0, '#8a5230');
  timber.addColorStop(0.2, '#5a2f18');
  timber.addColorStop(1, '#2b130a');
  g.fillStyle = '#1c0b05';
  g.beginPath();
  g.roundRect(0, 0, width, height, 17);
  g.fill();
  g.fillStyle = timber;
  g.beginPath();
  g.roundRect(3, 3, width - 6, height - 6, 14);
  g.fill();

  // The painted face, its brush strokes following the grain. They're faint, so the route's colour stays its own.
  g.save();
  g.beginPath();
  g.roundRect(FRAME, FRAME, width - 2 * FRAME, height - 2 * FRAME, 6);
  g.clip();
  g.fillStyle = colour;
  g.fillRect(0, 0, width, height);
  const rand = seededRandom(7);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(255, 244, 214, 0.13)' : 'rgba(30, 10, 0, 0.13)';
    g.fillRect(rand() * width - 40, FRAME + rand() * (height - 2 * FRAME), 40 + rand() * width * 0.6, 1.5 + rand() * 3);
  }
  // The frame's shadow across the top of the face.
  g.fillStyle = 'rgba(20, 6, 0, 0.35)';
  g.fillRect(0, FRAME, width, 5);
  g.restore();

  const dark = needsDarkLettering(colour);
  g.font = LETTERING;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  // Centred by the height of its figures, whichever font it's in.
  const figures = g.measureText('0');
  const x = width / 2, y = (height + figures.actualBoundingBoxAscent - figures.actualBoundingBoxDescent) / 2;
  g.fillStyle = dark ? 'rgba(255, 250, 230, 0.5)' : 'rgba(25, 6, 0, 0.7)';
  g.fillText(text, x + 2, y + 4);
  g.fillStyle = dark ? '#24110a' : '#fff6de';
  g.fillText(text, x, y);
}

let sharedStar: THREE.SpriteMaterial | null = null;
/** A carved wooden star, gilded, with a dark edge: drawn once and shared by every saved stop. */
export function starMaterial(): THREE.SpriteMaterial {
  if (sharedStar) return sharedStar;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const middle = { x: size / 2, y: size * 0.53 };
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? size * 0.43 : size * 0.205;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: middle.x + Math.cos(a) * r, y: middle.y + Math.sin(a) * r };
  });
  const outline = new Path2D();
  for (const p of points) outline.lineTo(p.x, p.y);
  outline.closePath();
  g.lineJoin = 'round';
  g.lineWidth = size * 0.13;
  g.strokeStyle = '#2b1208';
  g.stroke(outline);

  // Each arm is carved to a ridge down its middle, so its two sides catch the light (from the upper left) differently.
  const shadow = new THREE.Color('#b35c0c'), gold = new THREE.Color('#f7b22a'), shine = new THREE.Color('#fff0a0');
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const outward = Math.atan2((p.y + q.y) / 2 - middle.y, (p.x + q.x) / 2 - middle.x);
    // A side leans away from its arm's ridge as well as outward.
    const lean = outward + (i % 2 === 0 ? 0.9 : -0.9);
    const lit = Math.cos(lean + (Math.PI * 3) / 4);
    const colour = lit > 0 ? gold.clone().lerp(shine, lit * 0.8) : gold.clone().lerp(shadow, -lit);
    g.fillStyle = g.strokeStyle = `#${colour.getHexString()}`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(middle.x, middle.y);
    g.lineTo(p.x, p.y);
    g.lineTo(q.x, q.y);
    g.closePath();
    g.fill();
    g.stroke();
  });
  // Wood grain showing through the gilding, and a worn bright rim.
  g.save();
  g.clip(outline);
  const rand = seededRandom(11);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = 'rgba(110, 50, 0, 0.16)';
    g.fillRect(rand() * size - 20, rand() * size, 30 + rand() * 50, 1.5);
  }
  g.restore();
  g.lineWidth = 2.5;
  g.strokeStyle = 'rgba(255, 232, 150, 0.85)';
  g.stroke(outline);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  sharedStar = new THREE.SpriteMaterial({ map: texture, depthWrite: false, fog: false, sizeAttenuation: false });
  return sharedStar;
}
