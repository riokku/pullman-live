/** How long the last word on a run stays up (s). */
const LINGERS = 1.8;

/** The sign over the road that counts daring moves in a row (see `daring.ts`): the latest, how many, and a bar for the time left to do another. */
export class DaringSign {
  readonly element = document.createElement('div');
  private readonly words = document.createElement('span');
  private readonly under = document.createElement('small');
  private readonly bar = document.createElement('i');
  private lingers = 0;

  constructor() {
    this.element.className = 'daring-sign';
    this.element.setAttribute('aria-hidden', 'true'); // (Too quick to read out.)
    this.element.hidden = true;
    this.element.append(this.words, this.under, this.bar);
    document.body.append(this.element);
  }

  /** A feat, the `chain`th in a row, and what the run's worth so far. */
  show(words: string, chain: number, worth: string): void {
    this.put(words, [chain > 1 ? `×${chain}` : '', worth].filter(Boolean).join(' · '));
    this.bar.hidden = false;
    this.lingers = 0;
  }

  /** The run's over, well or badly. */
  end(words: string, under: string): void {
    this.put(words, under);
    this.bar.hidden = true;
    this.lingers = LINGERS;
  }

  hide(): void { this.element.hidden = true; this.lingers = 0; }

  /** Call each frame: `left` is the share of the time to the next feat that's left. */
  update(dt: number, left: number): void {
    if (this.element.hidden) return;
    if (this.lingers > 0) { if ((this.lingers -= dt) <= 0) this.hide(); } else this.bar.style.transform = `scaleX(${left.toFixed(3)})`;
  }

  private put(words: string, under: string): void {
    this.words.textContent = words;
    this.under.textContent = under;
    this.element.hidden = false;
    this.element.classList.remove('is-new');
    void this.element.offsetWidth; // (so it pops each time)
    this.element.classList.add('is-new');
  }
}
