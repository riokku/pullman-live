import type { Toss } from './fight';
import { connectedPads, stick } from '../drive/gamepad';

/** What's being held this moment: which way to go across the screen (right and down are more than 0), and the moves: `special` is the pot lid or the slam, `area` the soup or the whirlwind, `magic` the spell. */
export interface Held { x: number; y: number; attack: boolean; dash: boolean; jump: boolean; special: boolean; area: boolean; magic: boolean }
type Move = 'attack' | 'dash' | 'jump' | Toss;
const TOSSES: readonly Toss[] = ['special', 'area', 'magic'];

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | Move | 'spin-left' | 'spin-right'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'attack', Enter: 'attack', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyR: 'special', KeyF: 'area', KeyT: 'magic', KeyQ: 'spin-left', KeyE: 'spin-right',
};
/** Turning the view: radians for each pixel dragged with the mouse or a finger, and a second for a held key or a controller's stick. */
const DRAG = 0.0055, SWIPE = 0.0075, SPIN = 2.6, NOD = 1.6;
/** How far the thumbstick's knob goes (pixels), and how far before it counts. */
const STICK = 52, STICK_REST = 0.18;

/** Keys and mouse, a game controller, or a thumbstick and big buttons on touch screens. */
export class FightControls {
  /** Where the mouse is on the canvas, if it's what you're aiming with. */
  mouse: { x: number; y: number } | null = null;
  readonly pad: HTMLElement;
  private readonly down = new Set<string>();
  /** Pressed since the last read, even if already let go: a quick tap can be over between two frames. */
  private readonly tapped = new Set<string>();
  private readonly fingers: Record<Move, boolean> = { attack: false, dash: false, jump: false, special: false, area: false, magic: false };
  private thumb: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private readonly base: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly padWas = { stop: false, step: false, behind: false };
  /** Where the mouse was as it drags the view round, and each finger doing so. */
  private drag: { x: number; y: number } | null = null;
  private readonly lookers = new Map<number, { x: number; y: number }>();
  /** Escape, or View on a controller. */
  onLeave: (() => void) | null = null;
  /** Turning the view (radians round and down), bringing it closer (less than 1) or further off, and swinging it back behind the hero. */
  onTurn: ((round: number, down: number) => void) | null = null;
  onZoom: ((times: number) => void) | null = null;
  onStep: (() => void) | null = null;
  onBehind: (() => void) | null = null;
  /** Any first press: browsers only allow sound after one. */
  onPress: (() => void) | null = null;
  onMute: (() => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly active: () => boolean) {
    this.pad = document.createElement('div');
    this.pad.className = 'fight-pad';
    this.pad.hidden = true;
    this.pad.innerHTML = '<div class="fight-stick" aria-hidden="true"><i></i></div><button type="button" data-move="dash">Dash</button><button type="button" data-move="jump">Jump</button><button type="button" data-move="special">Lid</button><button type="button" data-move="area">Soup</button><button type="button" data-move="magic">Kitchen</button><button type="button" data-move="attack">Bonk</button>';
    this.base = this.pad.querySelector('.fight-stick')!;
    this.knob = this.base.querySelector('i')!;
    document.body.append(this.pad);
    for (const button of this.pad.querySelectorAll<HTMLButtonElement>('button')) {
      const move = button.dataset.move as Move;
      const set = (on: boolean) => (e: PointerEvent) => { e.preventDefault(); this.fingers[move] = on; if (on) this.tapped.add(move); button.classList.toggle('is-down', on); if (on) { button.setPointerCapture(e.pointerId); this.onPress?.(); } };
      button.addEventListener('pointerdown', set(true));
      for (const up of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(up, set(false));
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    addEventListener('keydown', (e) => this.key(e, true), { capture: true });
    addEventListener('keyup', (e) => this.key(e, false), { capture: true });
    addEventListener('blur', () => this.release());
    // The map's own taps and drags on the canvas are kept out while fighting.
    const mine = (event: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', act: (e: PointerEvent) => void) => addEventListener(event, (e) => {
      if (!this.active() || e.target !== this.canvas) return;
      e.stopPropagation();
      act(e);
    }, { capture: true });
    mine('pointerdown', (e) => {
      this.onPress?.();
      if (e.pointerType === 'mouse') { this.aim(e); this.canvas.setPointerCapture(e.pointerId); if (e.button === 0) this.press('mouse-attack'); else this.drag = { x: e.clientX, y: e.clientY }; }
      // The left side of the screen runs, the rest looks round.
      else if (this.thumb || e.clientX > innerWidth * 0.45) { this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.canvas.setPointerCapture(e.pointerId); }
      else { this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.canvas.setPointerCapture(e.pointerId); this.showThumb(); }
    });
    mine('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        this.aim(e);
        // (Pressing one mouse button while another's held comes as a move.)
        if (e.button === 0) { if (e.buttons & 1) this.press('mouse-attack'); else this.down.delete('mouse-attack'); }
        if (e.button > 0) this.drag = e.buttons & 6 ? { x: e.clientX, y: e.clientY } : null;
        if (this.drag) { this.onTurn?.((this.drag.x - e.clientX) * DRAG, (e.clientY - this.drag.y) * DRAG); this.drag = { x: e.clientX, y: e.clientY }; }
      } else if (this.thumb?.id === e.pointerId) this.slide(e);
      else this.lookRound(e);
    });
    const lift = (e: PointerEvent) => {
      this.lookers.delete(e.pointerId);
      if (e.pointerType === 'mouse') { this.down.delete('mouse-attack'); this.drag = null; }
      else if (this.thumb?.id === e.pointerId) { this.thumb = null; this.showThumb(); }
    };
    mine('pointerup', lift);
    mine('pointercancel', lift);
    canvas.addEventListener('wheel', (e) => { if (!this.active()) return; e.preventDefault(); this.onZoom?.(Math.exp(clampWheel(e) * 0.0012)); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { if (this.active()) e.preventDefault(); });
  }

  private press(what: string): void { this.down.add(what); this.tapped.add(what); }

  private aim(e: PointerEvent): void { this.mouse = { x: e.clientX, y: e.clientY }; }

  /** One finger turns the view; two pinch it closer or further off. */
  private lookRound(e: PointerEvent): void {
    const was = this.lookers.get(e.pointerId);
    if (!was) return;
    const other = [...this.lookers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) this.onZoom?.(Math.hypot(was.x - other.x, was.y - other.y) / Math.max(20, Math.hypot(e.clientX - other.x, e.clientY - other.y)));
    else this.onTurn?.((was.x - e.clientX) * SWIPE, (e.clientY - was.y) * SWIPE);
    this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  /** The stick's middle follows a thumb that wanders past its edge. */
  private slide(e: PointerEvent): void {
    const t = this.thumb!, dx = e.clientX - t.x, dy = e.clientY - t.y, far = Math.hypot(dx, dy), over = Math.max(0, far - STICK) / (far || 1);
    t.x += dx * over; t.y += dy * over;
    t.dx = (e.clientX - t.x) / STICK; t.dy = (e.clientY - t.y) / STICK;
    this.showThumb();
  }

  /** Writes what this hero's two big moves and spell are called on their buttons. */
  nameMoves(names: Record<Toss, string>): void {
    for (const move of TOSSES) this.pad.querySelector(`[data-move=${move}]`)!.textContent = names[move];
  }

  /** Fills those buttons as each gets ready again (0 to 1), and counts down the `seconds` left for the spell. */
  showReady(ready: Record<Toss, number>, seconds: number): void {
    for (const move of TOSSES) this.pad.querySelector<HTMLElement>(`[data-move='${move}']`)!.style.setProperty('--ready', ready[move].toFixed(2));
    countDown(this.pad.querySelector<HTMLElement>('[data-move=magic]')!, seconds);
  }

  private showThumb(): void {
    const t = this.thumb;
    this.base.classList.toggle('is-held', !!t);
    this.base.style.translate = t ? `${t.x - this.base.offsetLeft - this.base.offsetWidth / 2}px ${t.y - this.base.offsetTop - this.base.offsetHeight / 2}px` : '';
    this.knob.style.translate = t ? `${t.dx * STICK}px ${t.dy * STICK}px` : '';
  }

  private key(e: KeyboardEvent, on: boolean): void {
    if (!this.active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (on && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.onLeave?.(); return; }
    if (on && e.code === 'KeyM' && !e.repeat) { e.stopPropagation(); this.onMute?.(); return; }
    if (on && e.code === 'KeyC' && !e.repeat) { e.stopPropagation(); this.onBehind?.(); return; }
    // Buttons on the board still work from the keyboard.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    const move = KEYS[e.code];
    if (!move) return;
    e.preventDefault();
    e.stopPropagation();
    if (on) {
      this.press(move);
      this.onPress?.();
      // Attacking from the keys aims by where you're going, not a mouse left lying about.
      if (move === 'attack') this.mouse = null;
    } else this.down.delete(move);
  }

  /** Reads everything that's held. Call it once a frame, `dt` seconds after the last. */
  read(dt: number): Held {
    const has = (k: string) => this.down.has(k) || this.tapped.has(k);
    let x = (has('right') ? 1 : 0) - (has('left') ? 1 : 0), y = (has('down') ? 1 : 0) - (has('up') ? 1 : 0);
    let attack = has('attack') || has('mouse-attack') || this.fingers.attack, dash = has('dash') || this.fingers.dash, jump = has('jump') || this.fingers.jump, special = has('special') || this.fingers.special, area = has('area') || this.fingers.area, magic = has('magic') || this.fingers.magic;
    if (this.thumb && Math.hypot(this.thumb.dx, this.thumb.dy) > STICK_REST) { x += this.thumb.dx; y += this.thumb.dy; }
    let round = (has('spin-left') ? 1 : 0) - (has('spin-right') ? 1 : 0), nod = 0;
    this.tapped.clear();
    const pad = connectedPads()?.find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      const held = (i: number) => !!pad.buttons[i]?.pressed, px = stick(pad.axes[0] ?? 0) + (held(15) ? 1 : 0) - (held(14) ? 1 : 0), py = stick(pad.axes[1] ?? 0) + (held(13) ? 1 : 0) - (held(12) ? 1 : 0);
      x += px; y += py;
      const hit = held(2) || held(7), slip = held(1) || held(5), hop = held(0), fling = held(3), pour = held(6), cast = held(4);
      if (px || py || hit || slip || hop || fling || pour || cast) this.mouse = null;
      attack ||= hit; dash ||= slip; jump ||= hop; special ||= fling; area ||= pour; magic ||= cast;
      round -= stick(pad.axes[2] ?? 0);
      nod += stick(pad.axes[3] ?? 0);
      const once = (key: 'stop' | 'step' | 'behind', i: number, act: (() => void) | null) => { if (held(i) && !this.padWas[key]) act?.(); this.padWas[key] = held(i); };
      once('step', 10, this.onStep);
      once('behind', 11, this.onBehind);
      once('stop', 8, this.onLeave);
    }
    if (round || nod) this.onTurn?.(round * SPIN * dt, nod * NOD * dt);
    const far = Math.hypot(x, y);
    const over = Math.max(1, far);
    return { x: x / over, y: y / over, attack, dash, jump, special, area, magic };
  }

  release(): void {
    this.down.clear();
    this.tapped.clear();
    for (const move of Object.keys(this.fingers) as Move[]) this.fingers[move] = false;
    this.thumb = this.drag = null;
    this.lookers.clear();
    this.showThumb();
  }
}

/** Writes the whole seconds left on a spell's badge or button, or nothing once it's ready. */
export function countDown(badge: HTMLElement, seconds: number): void {
  const left = seconds > 0 ? `${Math.ceil(seconds)}` : '';
  if ((badge.dataset.left ?? '') === left) return;
  if (left) badge.dataset.left = left; else delete badge.dataset.left;
}

/** A wheel's turn in pixels: some mice count in lines, and none should zoom right in at one go. */
function clampWheel(e: WheelEvent): number { return Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 33 : 1))); }
