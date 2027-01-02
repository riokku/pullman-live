import { setIconText } from '../icons';
import { LENTILS, type GoldenLentil, type Scrapbook } from './goldenLentils';
import { type Level, STICKERS, type Sticker, type StickerAlbum } from './stickers';

/** A story you've just found stays up this long (seconds) while you drive on, plus a little for each word. */
const SHOWN_FOR = 5, PER_WORD = 0.3;
/** And a sticker you've just earned (seconds). */
const STICKER_FOR = 6;

type Chapter = 'stickers' | 'lentils';

/** The scrapbook you open from the menu, and the card with a sticker you've just earned or the story of a lentil you've just found. */
export class ScrapbookPages {
  private readonly pages = document.createElement('div');
  private readonly card = document.createElement('div');
  private left = 0;
  /** Which part of the book it opens at: the one you looked at last. */
  private chapter: Chapter = 'stickers';
  /** Stickers just earned, waiting for the card to be free. */
  private readonly earned: Sticker[] = [];
  /** Called when the book is shut. */
  onClose?: () => void;

  constructor(private readonly book: Scrapbook, private readonly album: StickerAlbum) {
    this.pages.className = 'scrapbook';
    this.pages.hidden = true;
    this.pages.setAttribute('role', 'dialog');
    this.pages.setAttribute('aria-label', 'Scrapbook of stickers and golden lentils');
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
    this.card.classList.remove('is-sticker');
    this.card.replaceChildren(heading, words(lentil.story), count, button('Got it', () => this.hush()));
    this.card.hidden = false;
    this.left = SHOWN_FOR + PER_WORD * lentil.story.split(/\s+/).length;
  }

  /** Shows off stickers you've just earned, one after another. */
  award(stickers: readonly Sticker[]): void { this.earned.push(...stickers); }

  private showSticker(sticker: Sticker): void {
    const heading = document.createElement('h2'), count = document.createElement('p'), isGold = this.album.level(sticker) === 2;
    heading.textContent = isGold ? 'A gold sticker!' : 'A new sticker!';
    count.className = 'lentil-count';
    count.textContent = `${this.album.count} of ${STICKERS.length} stickers`;
    this.card.replaceChildren(stickerPicture(sticker, this.album.level(sticker)), heading, words(sticker.name), count);
    this.card.classList.add('is-sticker');
    this.card.hidden = false;
    this.left = STICKER_FOR;
  }

  /** Takes the card down when it's been up long enough, and puts up the next sticker you've earned. */
  update(dt: number): void {
    if (this.card.hidden) {
      const next = this.earned.shift();
      if (next) this.showSticker(next);
      return;
    }
    this.left -= dt;
    if (this.left <= 0) this.hush();
  }

  /** Takes the card down now. */
  hush(): void { this.card.hidden = true; }

  /** Opens the book where you last had it open. */
  show(): void {
    this.hush();
    const heading = document.createElement('h2'), list = document.createElement('ol'), ends = document.createElement('div');
    setIconText(heading, '📚 Your scrapbook');
    ends.className = 'scrapbook-ends';
    const close = button('Back to driving', () => this.close());
    ends.append(close);
    const about = this.chapter === 'stickers' ? this.stickerPages(list) : this.lentilPages(list, ends);
    this.pages.replaceChildren(heading, this.chapters(), words(about), list, ends);
    this.pages.hidden = false;
    close.focus({ preventScroll: true });
    list.scrollTop = 0;
  }

  /** The two parts of the book, and how full each is. */
  private chapters(): HTMLElement {
    const row = document.createElement('div');
    row.className = 'scrapbook-chapters';
    for (const [chapter, label] of [['stickers', `★ Stickers ${this.album.count}/${STICKERS.length}`], ['lentils', `🟡 Lentils ${this.book.found}/${LENTILS.length}`]] as const) {
      const tab = button('', () => { this.chapter = chapter; this.show(); });
      setIconText(tab, label);
      tab.setAttribute('aria-pressed', String(chapter === this.chapter));
      row.append(tab);
    }
    return row;
  }

  /** Every sticker, with your best, and what it takes to earn it or to turn it gold. */
  private stickerPages(list: HTMLElement): string {
    for (const sticker of STICKERS) {
      const page = document.createElement('li'), text = document.createElement('div'), title = document.createElement('h3');
      const level = this.album.level(sticker), best = this.album.best(sticker);
      page.className = `scrapbook-sticker${level ? ' is-found' : ''}`;
      title.textContent = sticker.name;
      text.append(title);
      if (best) {
        const line = words('');
        line.className = 'scrapbook-best';
        setIconText(line, `Best: ${best}`);
        text.append(line);
      }
      text.append(words(level === 2 ? 'Gold! There’s no better.' : level ? `For gold: ${sticker.gold.replace(/^./, (first) => first.toLowerCase())}.` : `${sticker.how}.`));
      page.append(stickerPicture(sticker, this.album.level(sticker)), text);
      list.append(page);
    }
    return 'Do a job well, or win a food fight, and its sticker goes in here. Do it superbly and it gets a gold edge.';
  }

  /** A story on each page you've filled, and a hint on each you haven't. */
  private lentilPages(list: HTMLElement, ends: HTMLElement): string {
    for (const lentil of LENTILS) {
      const page = document.createElement('li'), title = document.createElement('h3'), has = this.book.has(lentil);
      page.className = has ? 'is-found' : '';
      setIconText(title, has ? `🟡 ${lentil.title}` : 'Still hidden');
      page.append(title, words(has ? lentil.story : `${lentil.hint}.`));
      list.append(page);
    }
    if (this.book.full) ends.append(button('Hide them all again', () => { this.book.startAgain(); this.show(); }));
    return 'A dozen golden lentils are hidden around Pullman. Each one you drive up to tells a true story about the spot.';
  }

  close(): void {
    if (!this.open) return;
    this.pages.hidden = true;
    this.onClose?.();
  }
}

/** The sticker itself: a round of coloured paper with a white edge, a gold one, or only its outline. */
export function stickerPicture(sticker: Sticker, level: Level): HTMLElement {
  const el = document.createElement('span');
  el.className = `sticker${level === 2 ? ' is-gold' : level ? '' : ' is-empty'}`;
  el.style.setProperty('--paper', sticker.colour);
  el.setAttribute('aria-hidden', 'true');
  setIconText(el, sticker.emoji);
  return el;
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
