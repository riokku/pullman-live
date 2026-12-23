/** The two ways into Pullman Live, kept apart (see `docs/decisions/0009-start-screen.md`). */
export type Mode = 'map' | 'drive';

/** Share links that open something on the map, so they go straight there rather than to the start screen. */
const MAP_LINKS = ['#place=', '#building=', '#stop=', '#route=', '#bus=', '#tour'];

/**
 * Which way in a link chooses for itself: `#drive` opens the driving game, a shared stop, bus,
 * route, place or the tour opens the live map, and anything else shows the start screen (null).
 */
export function modeForLink(hash: string): Mode | null {
  if (hash === '#drive') return 'drive';
  if (MAP_LINKS.some((prefix) => hash === prefix || hash.startsWith(prefix))) return 'map';
  return null;
}

/**
 * The screen everyone sees first: it shows while the town loads, then offers the live map or the
 * driving game. A choice made while it's still loading is kept until the town is ready. It comes
 * back whenever someone leaves either one.
 */
export class StartScreen {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private loaded = false;
  private waiting: Mode | null = null;
  /** Called with the choice once the town is ready for it. */
  onChoose: ((mode: Mode) => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.status = root.querySelector('#loading-text')!;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
      button.addEventListener('click', () => this.choose(button.dataset.mode as Mode));
    }
  }

  get open(): boolean {
    return !this.root.classList.contains('done');
  }

  /** Picks a way in, as if its button had been pressed. */
  choose(mode: Mode): void {
    if (!this.open) return;
    if (this.loaded) {
      this.hide();
      this.onChoose?.(mode);
      return;
    }
    this.waiting = mode;
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
  }

  /**
   * The town has loaded: go in now if a choice is waiting, otherwise wait for one (the town shows
   * behind). If a link has already gone in (the screen is hidden), it's ready for when they come back.
   */
  ready(): void {
    this.loaded = true;
    this.root.classList.add('loaded');
    this.status.hidden = true;
    if (!this.open) {
      this.waiting = null;
    } else if (this.waiting) {
      const mode = this.waiting;
      this.waiting = null;
      this.choose(mode);
    } else {
      this.focusFirst();
    }
  }

  show(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-mode]')) button.removeAttribute('aria-pressed');
    this.root.classList.remove('done');
    this.focusFirst();
  }

  hide(): void {
    this.root.classList.add('done');
  }

  private focusFirst(): void {
    this.root.querySelector<HTMLButtonElement>('[data-mode]')?.focus({ preventScroll: true });
  }
}
