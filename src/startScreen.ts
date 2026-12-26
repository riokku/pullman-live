/** The two ways into Pullman Live, kept apart (see `docs/decisions/0009-start-screen.md`). */
export type Mode = 'map' | 'drive' | 'fight';

/** Share links that open something on the map, so they go straight there rather than to the start screen. */
const MAP_LINKS = ['#place=', '#building=', '#stop=', '#route=', '#bus=', '#tour'];

/**
 * Which way in a link chooses for itself: `#drive` opens the driving game, `#invasion` the fight being tried out (it has no button here yet: see
 * docs/combat-plan.md), a shared stop, bus,
 * route, place or the tour opens the live map, and anything else shows the start screen (null).
 */
export function modeForLink(hash: string): Mode | null {
  if (hash === '#drive') return 'drive';
  if (hash === '#invasion') return 'fight';
  if (MAP_LINKS.some((prefix) => hash === prefix || hash.startsWith(prefix))) return 'map';
  return null;
}

/**
 * The screen everyone sees first: only the sign and what's loading, until the town is ready to play
 * in; then the live map and the driving game, each with its button. It comes back whenever someone
 * leaves either one.
 */
export class StartScreen {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  /** Whether the town is there to go into. */
  loaded = false;
  /** Called with the choice. */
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

  /** Says what's loading, and how much of it is done (0 to 1; leave it out where there's no telling). */
  say(text: string, done = 0): void {
    this.status.textContent = text;
    this.root.style.setProperty('--done', String(done));
  }

  /** Covers the town again while what's been chosen gets ready: only the sign and what's loading, as at first. */
  wait(text: string): void {
    // (Straight on from the first loading, the bar carries on from where it was.)
    const again = !this.open || this.root.classList.contains('loaded');
    this.root.classList.remove('done', 'loaded');
    this.status.hidden = false;
    this.say(text, again ? 0 : 0.92);
  }

  /** Picks a way in, as if its button had been pressed. Does nothing until the town has loaded. Whoever's listening hides the screen once it's ready. */
  choose(mode: Mode): void {
    // (Nor while a choice already made is getting ready.)
    if (!this.open || !this.root.classList.contains('loaded')) return;
    this.onChoose?.(mode);
  }

  /** The town has loaded: show the two ways in (or, if a link is about to go in, have them ready for later). */
  ready(offer = true): void {
    this.loaded = true;
    if (!offer) return;
    this.root.classList.add('loaded');
    this.status.hidden = true;
    this.focusFirst();
  }

  /** Back to the two ways in, with something to say if a link didn't work. */
  show(problem = ''): void {
    this.root.classList.remove('done');
    if (this.loaded) {
      this.root.classList.add('loaded');
      this.status.textContent = problem;
      this.status.hidden = !problem;
    }
    this.focusFirst();
  }

  hide(): void {
    this.root.classList.add('done');
  }

  private focusFirst(): void {
    this.root.querySelector<HTMLButtonElement>('[data-mode]')?.focus({ preventScroll: true });
  }
}
