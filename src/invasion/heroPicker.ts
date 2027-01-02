import { connectedPads, stick } from '../drive/gamepad';
import type { HeroKind } from './fight';
import { lastHero, rememberHero } from './heroes';
import { PLACE_KINDS, type PlaceKind, PLACES } from './places';
import { fightSticker, STICKERS } from '../drive/stickers';
import { stickerPicture } from '../drive/scrapbookPages';
import { bestWins, stickerFor } from './wins';

/** What each hero's card says. */
const CARDS: Record<HeroKind, { name: string; is: string; moves: string }> = {
  cook: { name: 'The Cook', is: 'Quick on their feet', moves: 'Pot lid · Soup spill · Flying kitchen' },
  farmer: { name: 'The Farmer', is: 'Slow, strong and sturdy', moves: 'Street slam · Hay whirlwind · Amber waves' },
};
const KINDS = Object.keys(CARDS) as HeroKind[];
const LAST_PLACE = 'pullman.fight.place';

/** "Who's it to be?": where to fight along the top, and the heroes standing there, each over their own card. Works with a finger, a mouse, the keys or a controller. */
export class HeroPicker {
  readonly element = document.createElement('div');
  /** Who's being looked at, and does a little dance. */
  over: HeroKind = lastHero();
  onPick: ((kind: HeroKind) => void) | null = null;
  /** Where you'll fight. */
  place: PlaceKind = rememberedPlace();
  onPlace: ((kind: PlaceKind) => void) | null = null;
  onLeave: (() => void) | null = null;
  private readonly places: Record<PlaceKind, HTMLButtonElement>;
  private readonly buttons: Record<HeroKind, HTMLButtonElement>;
  private padWas = { across: 0, up: 0, press: true, stop: true };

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
    const where = document.createElement('div'), top = document.createElement('header');
    where.className = 'fight-places';
    where.setAttribute('role', 'group');
    where.setAttribute('aria-label', 'Choose where to fight');
    this.places = Object.fromEntries(PLACE_KINDS.map((kind) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `<b>${PLACES[kind].name}</b><span>${PLACES[kind].is}</span>`;
      button.addEventListener('click', () => this.goTo(kind));
      where.append(button);
      return [kind, button];
    })) as Record<PlaceKind, HTMLButtonElement>;
    this.showStickers();
    this.showPlace();
    top.append(title, where);
    this.element.append(top, row);
    this.element.addEventListener('keydown', (e) => {
      const way = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
      const up = e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : 0;
      if (up) { e.preventDefault(); this.stepPlace(up); } else if (way) { e.preventDefault(); this.step(way); } else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.onLeave?.(); }
    });
  }

  open(): void {
    this.element.hidden = false;
    this.padWas = { across: 0, up: 0, press: true, stop: true };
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
    const held = (i: number) => !!pad.buttons[i]?.pressed, across = Math.round(stick(pad.axes[0] ?? 0)) + (held(15) ? 1 : 0) - (held(14) ? 1 : 0), up = Math.round(stick(pad.axes[1] ?? 0)) + (held(13) || held(5) ? 1 : 0) - (held(12) || held(4) ? 1 : 0), press = held(0), stop = held(1) || held(8), was = this.padWas;
    this.padWas = { across, up, press, stop };
    if (across && !was.across) this.step(across);
    if (up && !was.up) this.stepPlace(Math.sign(up));
    if (stop && !was.stop) this.onLeave?.();
    else if (press && !was.press) this.pick(this.over);
  }

  private step(way: number): void { this.buttons[KINDS[Math.max(0, Math.min(KINDS.length - 1, KINDS.indexOf(this.over) + Math.sign(way)))]].focus({ preventScroll: true }); }

  private stepPlace(way: number): void { this.goTo(PLACE_KINDS[(PLACE_KINDS.indexOf(this.place) + way + PLACE_KINDS.length) % PLACE_KINDS.length]); }

  private goTo(kind: PlaceKind): void {
    // The keys stay with the heroes.
    this.focus();
    if (kind === this.place) return;
    this.place = kind;
    try { localStorage.setItem(LAST_PLACE, kind); } catch { /* private browsing: just for this visit */ }
    this.showPlace();
    this.onPlace?.(kind);
  }

  /** Each place you've won has its sticker on its card. */
  showStickers(): void {
    const wins = bestWins();
    for (const kind of PLACE_KINDS) {
      const button = this.places[kind], level = stickerFor(wins[kind]);
      button.querySelector('.sticker')?.remove();
      if (level) button.append(stickerPicture(STICKERS.find(({ id }) => id === fightSticker(kind))!, level));
      const won = ['', ' Won.', ' Won without being knocked down.'][level];
      button.setAttribute('aria-label', `${PLACES[kind].name}. ${PLACES[kind].is}.${won}`);
    }
  }

  private showPlace(): void { for (const kind of PLACE_KINDS) { this.places[kind].classList.toggle('is-here', kind === this.place); this.places[kind].setAttribute('aria-pressed', String(kind === this.place)); } }

  private look(kind: HeroKind): void {
    this.over = kind;
    for (const k of KINDS) this.buttons[k].classList.toggle('is-over', k === kind);
  }

  private pick(kind: HeroKind): void {
    this.look(kind);
    rememberHero(kind);
    this.onPick?.(kind);
  }
}

function rememberedPlace(): PlaceKind {
  try { const last = localStorage.getItem(LAST_PLACE) as PlaceKind | null; return last && PLACE_KINDS.includes(last) ? last : 'main'; } catch { return 'main'; }
}
