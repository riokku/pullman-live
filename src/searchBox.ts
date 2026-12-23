import { iconNodes } from './icons';
import type { SearchIndex, SearchResult } from './search';

/** A short live line under a result: whether a shop is open, or a stop's next bus. */
export interface ResultStatus {
  text: string;
  tone: 'open' | 'closed' | 'soon' | 'bus';
}

/**
 * The "Search Pullman" box: type a shop, building, stop or bus route, pick one,
 * and the map glides there and opens its card (a route lights up instead).
 * Press "/" anywhere to jump into it.
 */
export class SearchBox {
  readonly root: HTMLElement;
  onChoose: ((result: SearchResult) => void) | null = null;
  /** Works out each result's live line as the list is shown. */
  statusOf: ((result: SearchResult) => ResultStatus | null) | null = null;
  /** How many minutes' walk a result is from you, once Near me has found you (null otherwise). */
  walkMinutesTo: ((result: SearchResult) => number | null) | null = null;
  private readonly input: HTMLInputElement;
  private readonly list: HTMLUListElement;
  private results: SearchResult[] = [];
  private active = -1;

  constructor(private readonly index: SearchIndex) {
    this.root = document.createElement('div');
    this.root.className = 'search-box';
    this.root.setAttribute('role', 'search');
    this.input = document.createElement('input');
    this.input.type = 'search';
    this.input.placeholder = 'Search Pullman';
    this.input.setAttribute('aria-label', 'Search for a place, building or bus stop');
    this.input.setAttribute('role', 'combobox');
    this.input.setAttribute('aria-autocomplete', 'list');
    this.input.setAttribute('aria-controls', 'search-results');
    this.input.setAttribute('aria-expanded', 'false');
    this.input.autocomplete = 'off';
    this.list = document.createElement('ul');
    this.list.id = 'search-results';
    this.list.className = 'suggestions search-results';
    this.list.setAttribute('role', 'listbox');
    this.root.append(this.input, this.list);

    this.input.addEventListener('input', () => this.suggest());
    this.input.addEventListener('focus', () => this.suggest());
    this.input.addEventListener('blur', () => setTimeout(() => this.hide(), 150));
    this.input.addEventListener('keydown', (event) => this.onKey(event));
    addEventListener('keydown', (event) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement;
      if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        this.input.focus();
      }
    });
  }

  private suggest(): void {
    this.results = this.index.search(this.input.value, 8, { routes: true });
    this.active = -1;
    this.list.replaceChildren(...this.results.map((result, i) => {
      const li = document.createElement('li');
      li.id = `search-result-${i}`;
      li.setAttribute('role', 'option');
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      const icon = result.kind === 'stop' ? '🚏' : result.kind === 'building' ? '🏛' : result.kind === 'route' ? '🚌' : '📍';
      button.append(...iconNodes(icon), ' ');
      if (result.colour) {
        const chip = document.createElement('span');
        chip.className = 'search-route-chip';
        chip.style.background = result.colour;
        chip.setAttribute('aria-hidden', 'true');
        button.append(chip);
      }
      button.append(result.label);
      const detail = document.createElement('small');
      const walk = this.walkMinutesTo?.(result) ?? null;
      detail.textContent = walk === null ? result.detail : `${result.detail} · ${walk} min walk`;
      button.append(detail);
      const status = this.statusOf?.(result);
      if (status) {
        const line = document.createElement('small');
        line.className = `search-status is-${status.tone}`;
        line.textContent = status.text;
        button.append(line);
      }
      // mousedown, so the choice lands before the box loses focus.
      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        this.choose(result);
      });
      li.append(button);
      return li;
    }));
    if (this.input.value.trim() && !this.results.length) {
      const li = document.createElement('li');
      li.className = 'search-empty';
      li.textContent = 'Nothing by that name on the map.';
      this.list.append(li);
    }
    this.input.setAttribute('aria-expanded', String(this.list.childElementCount > 0));
    this.input.removeAttribute('aria-activedescendant');
  }

  private onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!this.results.length) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active = (this.active + step + this.results.length) % this.results.length;
      this.list.querySelectorAll('li').forEach((li, i) => li.classList.toggle('active', i === this.active));
      this.input.setAttribute('aria-activedescendant', `search-result-${this.active}`);
    } else if (event.key === 'Enter') {
      const result = this.results[Math.max(this.active, 0)];
      if (result) this.choose(result);
    } else if (event.key === 'Escape') {
      this.input.value = '';
      this.hide();
      this.input.blur();
    }
  }

  private choose(result: SearchResult): void {
    this.input.value = result.label;
    this.hide();
    this.input.blur();
    this.onChoose?.(result);
  }

  private hide(): void {
    this.list.replaceChildren();
    this.input.setAttribute('aria-expanded', 'false');
  }
}
