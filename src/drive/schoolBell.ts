/**
 * The race to class (the late-for-class errand): the bell rings at a set time. Get your passenger
 * there before it and they miss nothing; after it, they lose a mark every few seconds.
 */

/** The marks to be had for turning up. */
export const MARKS = 10;
/** Late: a mark goes as the bell rings, and another this often (seconds). */
const MARK_EVERY = 3;
/** The last stretch before the bell, when you'd better get going (seconds). */
const HURRY = 15;

/** What your passenger says with this many seconds to go, or once the bell's gone (0). */
const SAYS: readonly (readonly [number, string])[] = [
  [Infinity, 'My alarm didn\'t go off! Please, just drive!'],
  [90, 'I haven\'t even had breakfast. Is that a granola bar?'],
  [65, 'It\'s an exam. Did I mention it\'s an exam?'],
  [40, 'I can almost see the clock tower!'],
  [15, 'Any second now... go, go, go!'],
  [0, 'That\'s the bell! Oh no, oh no, oh no!'],
];

export class SchoolBell {
  left = MARKS;
  /** Seconds until it rings; below 0 once it has. */
  toRing: number;
  private said = 0;

  constructor(rings: number) {
    this.toRing = rings;
  }

  get rung(): boolean {
    return this.toRing <= 0;
  }

  get wobble(): number {
    return this.rung ? 1 : Math.max(0, 1 - this.toRing / HURRY) * 0.3 + (this.toRing <= HURRY ? 0.7 : 0);
  }

  /** Moves the clock on `dt` seconds; says whether that cost a mark. */
  update(dt: number): boolean {
    this.toRing -= dt;
    const due = this.rung ? Math.max(0, MARKS - 1 - Math.floor(-this.toRing / MARK_EVERY)) : MARKS;
    if (due >= this.left) return false;
    this.left = due;
    return true;
  }

  /** Something new for your passenger to say, if it's time. */
  remark(): string | null {
    let line: string | null = null;
    while (this.said < SAYS.length && this.toRing <= SAYS[this.said][0]) line = SAYS[this.said++][1];
    return line;
  }
}
