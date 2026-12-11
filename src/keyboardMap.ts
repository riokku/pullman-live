import * as THREE from 'three';
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js';

/** Keys that move the map, and what they do. Shown in the keyboard help card. */
export const MAP_KEYS: [string, string][] = [
  ['Arrow keys or W A S D', 'Move around'],
  ['+ and −', 'Zoom in and out'],
  ['Q and E', 'Turn left and right'],
  ['R and F', 'Tilt up and down'],
  ['/', 'Search'],
  ['L', 'List of bus arrivals'],
  ['M', 'My stops'],
  ['P', 'Plan a trip'],
  ['N', 'Bus stops near me'],
  ['B', 'Bus route lines on or off'],
  ['Esc', 'Close the card or stop following'],
  ['?', 'Show these keys'],
];

const PAN: Record<string, [number, number]> = {
  ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1],
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
};
const ZOOM: Record<string, number> = { '+': -1, '=': -1, '-': 1, _: 1 };
const TURN: Record<string, number> = { q: 1, e: -1 };
const TILT: Record<string, number> = { r: -1, f: 1 };

/** True when a key press belongs to a text box, menu or similar, not the map. */
export function typingIn(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable);
}

/**
 * Moves the map with the keyboard: held keys glide the view smoothly, at a
 * speed that suits how far out you are.
 */
export class KeyboardMap {
  private readonly held = new Set<string>();
  private readonly offset = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly spherical = new THREE.Spherical();
  /** Called when the map starts moving by keyboard (e.g. to stop following a bus). */
  onMove: (() => void) | null = null;

  constructor(
    private readonly controls: MapControls,
    private readonly camera: THREE.PerspectiveCamera,
    /** Arrow keys are left alone while this says so (the tour uses them). */
    private readonly arrowsTaken: () => boolean,
    shortcuts: Record<string, () => void>,
  ) {
    addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || typingIn(event.target)) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key.startsWith('Arrow') && this.arrowsTaken()) return;
      if (shortcuts[event.key] && !event.repeat) {
        event.preventDefault();
        shortcuts[event.key]();
        return;
      }
      if (!(key in PAN || key in ZOOM || key in TURN || key in TILT)) return;
      // Arrow keys on a focused button or list should still move the map, but never scroll the page.
      event.preventDefault();
      if (!this.held.size) this.onMove?.();
      this.held.add(key);
    });
    addEventListener('keyup', (event) => {
      this.held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      if (event.key === 'Shift') this.held.clear();
    });
    addEventListener('blur', () => this.held.clear());
  }

  update(dt: number): void {
    if (!this.held.size) return;
    let px = 0, pz = 0, zoom = 0, turn = 0, tilt = 0;
    for (const key of this.held) {
      if (PAN[key]) { px += PAN[key][0]; pz += PAN[key][1]; }
      zoom += ZOOM[key] ?? 0;
      turn += TURN[key] ?? 0;
      tilt += TILT[key] ?? 0;
    }
    const { controls, camera } = this;
    this.offset.copy(camera.position).sub(controls.target);
    const distance = this.offset.length();
    if (px || pz) {
      // Move across the ground, in the direction the camera faces.
      camera.getWorldDirection(this.forward).setY(0).normalize();
      this.right.crossVectors(this.forward, camera.up).normalize();
      const step = Math.max(40, distance * 0.9) * dt;
      const move = this.forward.multiplyScalar(pz * step).addScaledVector(this.right, px * step);
      camera.position.add(move);
      controls.target.add(move);
    }
    if (zoom || turn || tilt) {
      this.spherical.setFromVector3(this.offset);
      this.spherical.radius = THREE.MathUtils.clamp(distance * Math.exp(zoom * dt * 1.4), controls.minDistance, controls.maxDistance);
      this.spherical.theta += turn * dt * 1.2;
      this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi + tilt * dt * 0.8, 0.05, controls.maxPolarAngle);
      camera.position.copy(controls.target).add(this.offset.setFromSpherical(this.spherical));
    }
  }
}
