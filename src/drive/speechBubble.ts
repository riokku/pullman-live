import * as THREE from 'three';
import { setIconText } from '../icons';

/** A bubble stays up this long (seconds), plus a little more for a long line... */
const SHOWN_FOR = 2.6;
const PER_WORD = 0.12;
/** ...and fades out over its last this-many seconds. */
const FADE = 0.35;

/**
 * A comic-style speech bubble over something in the 3D world: a small face or
 * icon and a line of words, kept over its spot on screen as the camera moves, then faded
 * away. Drive mode has two: one over your car for the passenger, one over
 * whoever's out walking and calling to you.
 */
export class SpeechBubble {
  readonly element: HTMLDivElement;
  private readonly words: HTMLSpanElement;
  private readonly face: HTMLSpanElement;
  private readonly spot = new THREE.Vector3();
  private readonly onScreen = new THREE.Vector3();
  private until = -Infinity;
  private shownFor = SHOWN_FOR;
  private halfWidth = 0;

  constructor(kind: 'rider' | 'street') {
    this.element = document.createElement('div');
    this.element.className = `speech-bubble speech-bubble--${kind}`;
    this.element.setAttribute('role', 'status');
    this.element.hidden = true;
    this.face = document.createElement('span');
    this.face.className = 'speech-bubble-face';
    this.face.setAttribute('aria-hidden', 'true');
    this.words = document.createElement('span');
    this.element.append(this.face, this.words);
    document.body.append(this.element);
  }

  /** The line shown, or '' when the bubble is down. */
  get line(): string {
    return this.element.hidden ? '' : this.words.textContent ?? '';
  }

  /** Pops up `line` with the icon for `emoji` at `now` (seconds), over the world point (x, y, z). */
  say(emoji: string, line: string, now: number, x: number, y: number, z: number): void {
    setIconText(this.face, emoji);
    this.words.textContent = line;
    this.spot.set(x, y, z);
    this.shownFor = SHOWN_FOR + PER_WORD * line.split(/\s+/).length;
    this.until = now + this.shownFor;
    this.element.hidden = false;
    // Restart the pop-in animation.
    this.element.classList.remove('is-new');
    void this.element.offsetWidth;
    this.element.classList.add('is-new');
    this.halfWidth = this.element.offsetWidth / 2;
  }

  /** Keeps the bubble over its point, which can move (`x, y, z`; omit to stay put), and fades it out in time. */
  update(now: number, camera: THREE.Camera, x?: number, y?: number, z?: number): void {
    if (this.element.hidden) return;
    const left = this.until - now;
    if (left <= 0) { this.hide(); return; }
    if (x !== undefined && y !== undefined && z !== undefined) this.spot.set(x, y, z);
    this.onScreen.copy(this.spot).project(camera);
    // Behind the camera: out of sight for now.
    const behind = this.onScreen.z > 1;
    // Kept a little in from the sides, so the words are never cut off on a phone.
    const edge = Math.min(innerWidth / 2, this.halfWidth + 8);
    const px = Math.min(innerWidth - edge, Math.max(edge, (this.onScreen.x * 0.5 + 0.5) * innerWidth));
    const py = (-this.onScreen.y * 0.5 + 0.5) * innerHeight;
    this.element.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
    this.element.style.opacity = behind ? '0' : String(Math.min(1, left / FADE));
  }

  hide(): void {
    this.element.hidden = true;
    this.until = -Infinity;
  }
}
