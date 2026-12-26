import { connectedPads, stick } from '../drive/gamepad';
import type { HeroKind } from './fight';

/** What each hero's card says. */
const CARDS: Record<HeroKind, { name: string; is: string; moves: string }> = {
  cook: { name: 'The Cook', is: 'Quick on their feet', moves: 'Pot lid · Soup spill · Flying kitchen' },
  farmer: { name: 'The Farmer', is: 'Slow, strong and wide', moves: 'Street slam · Hay whirlwind · Amber waves' },
};
const KINDS = Object.keys(CARDS) as HeroKind[];
const LAST = 'pullman.fight.hero';

/** "Who's it to be?": the heroes stand on the street, each over their own card. Works with a finger, a mouse, the keys or a controller. */
export class HeroPicker {
  readonly element = document.createElement('div');
  /** Who's being looked at, and does a little dance. */
  over: HeroKind = remembered();
  onPick: ((kind: HeroKind) => void) | null = null;
  onLeave: (() => void) | null = null;
  private readonly buttons: Record<HeroKind, HTMLButtonElement>;
  private padWas = { across: 0, press: true, stop: true };

  constructor() {
    this.element.className = 'fight-heroes';
    this.element.hidden = true;
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', 'Choose your hero');
    const title = document.createElement('strong');
    title.textContent = 'Who’s it to be?';
    const row = document.createElement('div');
    this.buttons = Object.fromEntries(KINDS.map((kind) => {
      const button = document.createElement('button'), { name, is, moves } = CARDS[kind];
      button.type = 'button';
      button.innerHTML = `<b>${name}</b><span>${is}</span><small>${moves}</small>`;
      button.addEventListener('pointerenter', () => this.look(kind));
      button.addEventListener('focus', () => this.look(kind));
      button.addEventListener('click', () => this.pick(kind));
      row.append(button);
      return [kind, button];
    })) as Record<HeroKind, HTMLButtonElement>;
    this.element.append(title, row);
    this.element.addEventListener('keydown', (e) => {
      const way = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
      if (way) { e.preventDefault(); this.step(way); } else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.onLeave?.(); }
    });
  }

  open(): void {
    this.element.hidden = false;
    this.padWas = { across: 0, press: true, stop: true };
    this.look(this.over);
    this.focus();
  }

  /** Puts the keys on whoever's being looked at (they can't be while the loading screen covers the cards). */
  focus(): void { this.buttons[this.over].focus({ preventScroll: true }); }

  close(): void { this.element.hidden = true; }

  /** Reads a controller, if there is one. Call it every frame while open. */
  poll(): void {
    const pad = connectedPads()?.find((p) => p?.connected && p.mapping === 'standard');
    if (!pad) return;
    const held = (i: number) => !!pad.buttons[i]?.pressed, across = Math.round(stick(pad.axes[0] ?? 0)) + (held(15) ? 1 : 0) - (held(14) ? 1 : 0), press = held(0), stop = held(1) || held(8), was = this.padWas;
    this.padWas = { across, press, stop };
    if (across && !was.across) this.step(across);
    if (stop && !was.stop) this.onLeave?.();
    else if (press && !was.press) this.pick(this.over);
  }

  private step(way: number): void { this.buttons[KINDS[Math.max(0, Math.min(KINDS.length - 1, KINDS.indexOf(this.over) + Math.sign(way)))]].focus({ preventScroll: true }); }

  private look(kind: HeroKind): void {
    this.over = kind;
    for (const k of KINDS) this.buttons[k].classList.toggle('is-over', k === kind);
  }

  private pick(kind: HeroKind): void {
    this.look(kind);
    try { localStorage.setItem(LAST, kind); } catch { /* private browsing: just for this visit */ }
    this.onPick?.(kind);
  }
}

function remembered(): HeroKind {
  try { return localStorage.getItem(LAST) === 'farmer' ? 'farmer' : 'cook'; } catch { return 'cook'; }
}
