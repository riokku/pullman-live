import { setIconText } from '../icons';
import { LENTILS, type GoldenLentil, type Scrapbook } from './goldenLentils';

/** A story you've just found stays up this long (seconds) while you drive on, plus a little for each word. */
const SHOWN_FOR = 5, PER_WORD = 0.3;

/** The scrapbook you open from the menu, and the card with the story of a lentil you've just found. */
export class ScrapbookPages {
  private readonly pages = document.createElement('div');
  private readonly card = document.createElement('div');
  private left = 0;
  /** Called when the book is shut. */
  onClose?: () => void;

  constructor(private readonly book: Scrapbook) {
    this.pages.className = 'scrapbook';
    this.pages.hidden = true;
    this.pages.setAttribute('role', 'dialog');
    this.pages.setAttribute('aria-label', 'Scrapbook of golden lentils');
    this.card.className = 'lentil-card';
    this.card.hidden = true;
    this.card.setAttribute('role', 'status');
    document.body.append(this.pages, this.card);
  }

  get open(): boolean { return !this.pages.hidden; }

  /** Shows the story of a lentil you've just found, for long enough to read it. */
  tell(lentil: GoldenLentil): void {
    const heading = document.createElement('h2'), count = document.createElement('p');
    setIconText(heading, `🟡 ${lentil.title}`);
    count.className = 'lentil-count';
    setIconText(count, this.book.full ? '🎉 That’s every one! The scrapbook is full' : `${this.book.found} of ${LENTILS.length} golden lentils found`);
    this.card.replaceChildren(heading, words(lentil.story), count, button('Got it', () => this.hush()));
    this.card.hidden = false;
    this.left = SHOWN_FOR + PER_WORD * lentil.story.split(/\s+/).length;
  }

  /** Takes the card down when it's been up long enough. */
  update(dt: number): void {
    if (this.card.hidden) return;
    this.left -= dt;
    if (this.left <= 0) this.hush();
  }

  /** Takes the card down now. */
  hush(): void { this.card.hidden = true; }

  /** Opens the book: a story on each page you've filled, and a hint on each you haven't. */
  show(): void {
    this.hush();
    const heading = document.createElement('h2'), list = document.createElement('ol'), ends = document.createElement('div');
    setIconText(heading, `📚 Golden lentils: ${this.book.found} of ${LENTILS.length}`);
    for (const lentil of LENTILS) {
      const page = document.createElement('li'), title = document.createElement('h3'), has = this.book.has(lentil);
      page.className = has ? 'is-found' : '';
      setIconText(title, has ? `🟡 ${lentil.title}` : 'Still hidden');
      page.append(title, words(has ? lentil.story : `${lentil.hint}.`));
      list.append(page);
    }
    ends.className = 'scrapbook-ends';
    const close = button('Back to driving', () => this.close());
    ends.append(close);
    if (this.book.full) ends.append(button('Hide them all again', () => { this.book.startAgain(); this.show(); }));
    this.pages.replaceChildren(heading, words('A dozen golden lentils are hidden around Pullman. Each one you drive up to tells a true story about the spot.'), list, ends);
    this.pages.hidden = false;
    close.focus({ preventScroll: true });
    list.scrollTop = 0;
  }

  close(): void {
    if (!this.open) return;
    this.pages.hidden = true;
    this.onClose?.();
  }
}

function words(text: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}

function button(label: string, press: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'drive-mode';
  b.textContent = label;
  b.addEventListener('click', press);
  return b;
}
