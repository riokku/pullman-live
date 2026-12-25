import { connectedPads, stick } from '../drive/gamepad';

/** What's being held this moment: which way to go across the screen (right and down are more than 0), and the three moves. */
export interface Held { x: number; y: number; attack: boolean; dash: boolean; jump: boolean }

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'attack' | 'dash' | 'jump'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'attack', Enter: 'attack', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash',
};
/** How far the thumbstick's knob goes (pixels), and how far before it counts. */
const STICK = 52, STICK_REST = 0.18;

/** Keys and mouse, a game controller, or a thumbstick and three big buttons on touch screens. */
export class FightControls {
  /** Where the mouse is on the canvas, if it's what you're aiming with. */
  mouse: { x: number; y: number } | null = null;
  readonly pad: HTMLElement;
  private readonly down = new Set<string>();
  private readonly fingers = { attack: false, dash: false, jump: false };
  private thumb: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private readonly base: HTMLElement;
  private readonly knob: HTMLElement;
  private padStopWas = false;
  /** Escape, or View on a controller. */
  onLeave: (() => void) | null = null;
  /** Any first press: browsers only allow sound after one. */
  onPress: (() => void) | null = null;
  onMute: (() => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly active: () => boolean) {
    this.pad = document.createElement('div');
    this.pad.className = 'fight-pad';
    this.pad.hidden = true;
    this.pad.innerHTML = '<div class="fight-stick" aria-hidden="true"><i></i></div><button type="button" data-move="dash">Dash</button><button type="button" data-move="jump">Jump</button><button type="button" data-move="attack">Bonk</button>';
    this.base = this.pad.querySelector('.fight-stick')!;
    this.knob = this.base.querySelector('i')!;
    document.body.append(this.pad);
    for (const button of this.pad.querySelectorAll<HTMLButtonElement>('button')) {
      const move = button.dataset.move as 'attack' | 'dash' | 'jump';
      const set = (on: boolean) => (e: PointerEvent) => { e.preventDefault(); this.fingers[move] = on; button.classList.toggle('is-down', on); if (on) { button.setPointerCapture(e.pointerId); this.onPress?.(); } };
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
      if (e.pointerType === 'mouse') { this.aim(e); this.down.add(e.button === 2 ? 'mouse-dash' : 'mouse-attack'); }
      else if (!this.thumb) { this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.canvas.setPointerCapture(e.pointerId); this.showThumb(); }
    });
    mine('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.aim(e);
      else if (this.thumb?.id === e.pointerId) this.slide(e);
    });
    const lift = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') this.down.delete(e.button === 2 ? 'mouse-dash' : 'mouse-attack');
      else if (this.thumb?.id === e.pointerId) { this.thumb = null; this.showThumb(); }
    };
    mine('pointerup', lift);
    mine('pointercancel', lift);
    canvas.addEventListener('contextmenu', (e) => { if (this.active()) e.preventDefault(); });
  }

  private aim(e: PointerEvent): void { this.mouse = { x: e.clientX, y: e.clientY }; }

  /** The stick's middle follows a thumb that wanders past its edge. */
  private slide(e: PointerEvent): void {
    const t = this.thumb!, dx = e.clientX - t.x, dy = e.clientY - t.y, far = Math.hypot(dx, dy), over = Math.max(0, far - STICK) / (far || 1);
    t.x += dx * over; t.y += dy * over;
    t.dx = (e.clientX - t.x) / STICK; t.dy = (e.clientY - t.y) / STICK;
    this.showThumb();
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
    // Buttons on the board still work from the keyboard.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    const move = KEYS[e.code];
    if (!move) return;
    e.preventDefault();
    e.stopPropagation();
    if (on) {
      this.down.add(move);
      this.onPress?.();
      // Attacking from the keys aims by where you're going, not a mouse left lying about.
      if (move === 'attack') this.mouse = null;
    } else this.down.delete(move);
  }

  read(): Held {
    const has = (k: string) => this.down.has(k);
    let x = (has('right') ? 1 : 0) - (has('left') ? 1 : 0), y = (has('down') ? 1 : 0) - (has('up') ? 1 : 0);
    let attack = has('attack') || has('mouse-attack') || this.fingers.attack, dash = has('dash') || has('mouse-dash') || this.fingers.dash, jump = has('jump') || this.fingers.jump;
    if (this.thumb && Math.hypot(this.thumb.dx, this.thumb.dy) > STICK_REST) { x += this.thumb.dx; y += this.thumb.dy; }
    const pad = connectedPads()?.find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      const held = (i: number) => !!pad.buttons[i]?.pressed, px = stick(pad.axes[0] ?? 0) + (held(15) ? 1 : 0) - (held(14) ? 1 : 0), py = stick(pad.axes[1] ?? 0) + (held(13) ? 1 : 0) - (held(12) ? 1 : 0);
      x += px; y += py;
      const hit = held(2) || held(7), slip = held(1) || held(5), hop = held(0);
      if (px || py || hit || slip || hop) this.mouse = null;
      attack ||= hit; dash ||= slip; jump ||= hop;
      if (held(8) && !this.padStopWas) this.onLeave?.();
      this.padStopWas = held(8);
    }
    const far = Math.hypot(x, y);
    return far > 1 ? { x: x / far, y: y / far, attack, dash, jump } : { x, y, attack, dash, jump };
  }

  release(): void {
    this.down.clear();
    this.fingers.attack = this.fingers.dash = this.fingers.jump = false;
    this.thumb = null;
    this.showThumb();
  }
}
