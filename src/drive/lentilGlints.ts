import * as THREE from 'three';
import { LENTILS, type Scrapbook } from './goldenLentils';

/** A lentil's half width, half thickness and how high its middle floats (metres). */
const RADIUS = 0.85, THICKNESS = 0.34, FLOATS_AT = 1.35;
/** They're drawn when they're this close (metres). */
const SEEN_WITHIN = 350;

/** The golden lentils themselves: each one turning slowly just over the ground, in a soft glow. */
export class LentilGlints {
  readonly group = new THREE.Group();
  private readonly each: THREE.Group[];

  constructor(private readonly standingAt: (x: number, z: number) => number) {
    this.group.name = 'golden-lentils';
    // The side of a lentil, from its bottom to its top: two shallow bowls meeting at a rounded rim.
    const side = Array.from({ length: 13 }, (_, i) => {
      const up = (i / 12 - 0.5) * Math.PI;
      return new THREE.Vector2(RADIUS * Math.cos(up) ** 0.8, THICKNESS * Math.sin(up));
    });
    side[0].x = side[12].x = 0;
    // Standing on its rim, so its face catches the light as it turns.
    const shape = new THREE.LatheGeometry(side, 28).rotateX(Math.PI / 2 - 0.25);
    const gold = new THREE.MeshPhongMaterial({ color: '#ffb52e', emissive: '#a35200', emissiveIntensity: 0.75, specular: '#fff3c4', shininess: 55 });
    const glow = new THREE.SpriteMaterial({ map: glowPicture(), color: '#ffd46b', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    this.each = LENTILS.map((lentil) => {
      const one = new THREE.Group(), seed = new THREE.Mesh(shape, gold), halo = new THREE.Sprite(glow);
      seed.castShadow = true;
      halo.scale.setScalar(5);
      one.add(seed, halo);
      one.position.set(lentil.x, 0, lentil.z);
      return one;
    });
    this.group.add(...this.each);
  }

  /** Turns and bobs the ones still hidden near (x, z). */
  update(clock: number, x: number, z: number, book: Scrapbook): void {
    LENTILS.forEach((lentil, i) => {
      const one = this.each[i];
      one.visible = !book.has(lentil) && Math.hypot(lentil.x - x, lentil.z - z) < SEEN_WITHIN;
      if (!one.visible) return;
      one.position.y = this.standingAt(lentil.x, lentil.z) + FLOATS_AT + Math.sin(clock * 2 + i) * 0.12;
      one.rotation.y = clock * 1.4 + i;
    });
  }
}

/** A round glow, brightest in the middle. */
function glowPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!, light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  light.addColorStop(0.35, 'rgba(255, 255, 255, 0.3)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
