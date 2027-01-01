import { paintIcons } from './icons';
import { EVENTS, nextGame, soon, upcoming, type EventId } from './whatsOn';

const BUTTON: Record<EventId, string> = { 'game-day': 'game-day-button', market: 'market-button', fourth: 'fourth-button', lentil: 'lentil-button', halloween: 'halloween-button', graduation: 'graduation-button', 'move-in': 'move-in-button' };

/** The What's on button, and the list of events it opens in the card: each with its own button, which its event listens to (see `main.ts`). */
export class WhatsOn {
  private readonly pill = document.getElementById('whats-on-button')!;
  private readonly root = document.getElementById('whats-on')!;
  private readonly list = this.root.querySelector('ul')!;
  private readonly rows = new Map(EVENTS.map((event) => {
    const button = document.getElementById(BUTTON[event.id])!, row = document.createElement('li'), words = document.createElement('p'), when = document.createElement('p'), badge = document.createElement('strong');
    words.append(event.name);
    when.className = 'note';
    row.append(words, button, when);
    return [event.id, { button, row, words, when, badge }] as const;
  }));

  /**
   * @param show opens the list in the card
   * @param shown an event has just been switched on: on a phone, the card gets out of its way
   */
  constructor(show: (root: HTMLElement) => void, shown: () => void) {
    this.root.remove();
    this.root.hidden = false;
    this.pill.addEventListener('click', () => { this.fill(new Date()); show(this.root); });
    for (const { button } of this.rows.values()) {
      button.addEventListener('click', () => { 
        if (button.getAttribute('aria-pressed') !== 'true') return;
        shown();
        // (On a phone, the row of buttons scrolls: bring this one in, as it's the way back.)
        this.mark();
        this.pill.scrollIntoView({ block: 'nearest', inline: 'center' });
      });
      new MutationObserver(() => this.mark()).observe(button, { attributeFilter: ['aria-pressed'] });
    }
    this.mark();
  }

  /** The button says what's on, whether that's today's or one you've switched on. */
  private mark(): void {
    const on = EVENTS.find(({ id }) => this.rows.get(id)!.button.getAttribute('aria-pressed') === 'true');
    this.pill.setAttribute('aria-pressed', String(!!on));
    this.pill.textContent = on ? `🎉 On now: ${on.name}` : '🎉 What’s on';
    paintIcons(this.pill);
  }

  private fill(now: Date): void {
    for (const event of upcoming(now)) {
      const { row, words, when, badge } = this.rows.get(event.id)!, game = event.id === 'game-day' ? nextGame(now) : '';
      when.textContent = game ? `Next: ${game}` : event.when;
      badge.textContent = soon(event, now);
      badge.remove();
      if (badge.textContent) words.append(' ', badge);
      this.list.append(row);
    }
  }
}
