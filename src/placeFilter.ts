import { isOpenAt } from './hours';
import { PLACE_CATEGORIES, placeCategory } from './palette';
import type { PlacePins } from './places';
import { pullmanNow } from './transit/schedule';

/**
 * A row of chips that narrows the map pins: one category at a time
 * (tap it again to show everything), plus "Open now".
 */
export class PlaceFilter {
  readonly root: HTMLElement;
  private category: string | null = null;
  private openNow = false;
  private readonly openChip: HTMLButtonElement;
  private readonly categoryChips: HTMLButtonElement[];

  constructor(private readonly pins: PlacePins) {
    this.root = document.createElement('div');
    this.root.className = 'place-filter';
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', 'Show only some places');

    this.openChip = chip('Open now', '#2e9e5b');
    this.openChip.classList.add('open-chip');
    this.openChip.addEventListener('click', () => {
      this.openNow = !this.openNow;
      this.apply();
    });
    this.categoryChips = PLACE_CATEGORIES.map(({ label, colour }) => {
      const button = chip(label === 'Shop' ? 'Shops' : label, colour);
      button.addEventListener('click', () => {
        this.category = this.category === label ? null : label;
        this.apply();
      });
      return button;
    });
    this.root.append(this.openChip, ...this.categoryChips);
    // Places open and close as the minutes pass.
    setInterval(() => { if (this.openNow) this.apply(); }, 60_000);
  }

  private apply(): void {
    const now = pullmanNow();
    const minutes = Math.floor(now.seconds / 60);
    const category = this.category, openNow = this.openNow;
    let count = 0;
    this.pins.filter(category || openNow
      ? (place) => {
        const show = (!category || placeCategory(place.k).label === category)
          && (!openNow || (!!place.h && isOpenAt(place.h, now.weekday, minutes) === true));
        if (show) count++;
        return show;
      }
      : null);
    this.openChip.setAttribute('aria-pressed', String(openNow));
    this.openChip.querySelector('.label')!.textContent = openNow ? `Open now · ${count}` : 'Open now';
    this.openChip.title = 'Only places that list their opening hours';
    PLACE_CATEGORIES.forEach(({ label }, i) => this.categoryChips[i].setAttribute('aria-pressed', String(category === label)));
  }
}

function chip(text: string, colour: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-pressed', 'false');
  const dot = document.createElement('span');
  dot.className = 'chip';
  dot.style.background = colour;
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = text;
  button.append(dot, label);
  return button;
}
