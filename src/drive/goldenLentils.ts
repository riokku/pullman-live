import { browserStorage } from './errands';

/** A golden lentil hidden in town, and the page of the scrapbook it fills. */
export interface GoldenLentil {
  id: string;
  /** What the page is called, once it's filled. */
  title: string;
  /** Where to look, for a page that's still empty. */
  hint: string;
  /** Something true about the spot. Where each fact comes from is in `docs/decisions/0283-golden-lentils.md`. */
  story: string;
  x: number;
  z: number;
}

/** Every golden lentil, in the scrapbook's order: from the river up to the wheat. */
export const LENTILS: readonly GoldenLentil[] = [
  {
    id: 'three-forks', title: 'Three Forks', x: -460, z: -228,
    hint: 'Where two streams meet, north-west of Main Street',
    story: 'Before it was Pullman, this was Three Forks, after three streams that meet here: Missouri Flat Creek, Dry Fork and the South Fork of the Palouse River. Bolin Farr camped by the water in 1876. The name Pullman was picked at a meeting of three settlers in 1881.',
  },
  {
    id: 'depot', title: 'The railroad depot', x: -162, z: -83,
    hint: 'Round the back of a place where trains used to stop',
    story: 'In the early 1910s, just as Pullman was seeing its first automobiles, the Northern Pacific Railway had a busy depot along the South Fork of the Palouse. The old depot is a heritage center now.',
  },
  {
    id: 'lentil-festival', title: 'A party for a lentil', x: 302, z: -30,
    hint: 'In the park beside a street called Lentil Lane',
    story: 'Since 1989 Pullman has thrown a party for the lentil. Every August the National Lentil Festival comes to Reaney Park, with a cook-off, a parade and free lentil chili. There really is a Lentil Lane next door.',
  },
  {
    id: 'stevens-hall', title: 'Out of the windows', x: 868, z: -112,
    hint: 'Behind the oldest residence hall on campus',
    story: 'Stevens Hall was built in 1895, partly from local basalt and campus clay. Clarence Hix, a student from 1905 to 1909, remembered dancing here after dinner until the head of the hall came down. Then everyone left by the windows.',
  },
  {
    id: 'bryan-hall', title: 'The clock tower', x: 870, z: -45,
    hint: 'Under the clock that glows crimson at night',
    story: 'Bryan Hall opened in 1909 as a library and auditorium, but its tower had no clock faces until at least 1910. Booker T. Washington, Helen Keller and John F. Kennedy all spoke inside. The clock has glowed crimson at night since 1946.',
  },
  {
    id: 'murrow', title: 'Good night, and good luck', x: 838, z: 58,
    hint: 'Beside a hall named after a famous voice on the radio',
    story: 'Edward R. Murrow, class of 1930, reported the Second World War from Europe, and in 1954 stood up to Senator Joseph McCarthy on national television. When he got his own postage stamp in 1994, it was first issued right here in Pullman.',
  },
  {
    id: 'nature-boy', title: 'Nature Boy', x: 978, z: 27,
    hint: 'Near a stone giant with a book',
    story: 'The 30-foot stone figure on the corner of Holland Library arrived in 1949. The sculpture is called The Reader, by Dudley Pratt. The students took one look and named it Nature Boy.',
  },
  {
    id: 'stadium', title: 'The night the stands burned', x: 1362, z: -22,
    hint: 'Just outside the football stadium',
    story: 'This was Rogers Field until a fire in 1970 burned down half its wooden stands. The Cougars played away from campus for two years. A million dollars was raised in three months, and Martin Stadium was ready in 1972.',
  },
  {
    id: 'cougar', title: 'Played like cougars', x: 1368, z: -148,
    hint: 'Close to a bronze cat',
    story: 'In 1919 the football team beat California 14 to 0, and a sportswriter said they “played like cougars”. Three days later the students voted for the name. From 1927 to 1978 the mascot was a live cougar, and the bronze one was put up to remember them.',
  },
  {
    id: 'cougar-gold', title: 'Why cheese comes in a can', x: 1658, z: -214,
    hint: 'Behind the best ice cream on campus',
    story: 'Wax cracked, and plastic wrap hadn’t been invented, so in the 1940s the college was paid to work out how to keep cheese in cans. Cougar Gold came out of it, named after Dr. N. S. Golding. The Creamery now makes about 250,000 cans of cheese a year.',
  },
  {
    id: 'vogel', title: 'The wheat that stood up', x: 1518, z: -167,
    hint: 'Behind a building named after a wheat breeder',
    story: 'Orville Vogel came to Pullman to breed wheat in 1931, and spent his whole career on it. His short, sturdy kinds gave harvests a quarter bigger, and helped start the Green Revolution that fed people around the world.',
  },
  {
    id: 'hills', title: 'Hills that fell from the sky', x: -2048, z: 354,
    hint: 'On top of a wheat hill, west of town',
    story: 'Nothing pushed these hills up. Wind dropped them here as fine dust, called loess, a little at a time for something like a million years. In places the dust is 75 meters (about 250 feet) deep, and it grows some of the best wheat and lentils there are.',
  },
];

/** You've found a lentil when you're this close to it (metres). */
export const FOUND_WITHIN = 4.5;
/** Within this (metres), you're told that something's glinting nearby. */
export const GLINTS_WITHIN = 70;

const STORAGE_KEY = 'pullman-live:golden-lentils';

/** Which lentils you've found, kept in this browser only (never sent anywhere). */
export class Scrapbook {
  private readonly kept = new Set<string>();

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]');
      if (Array.isArray(saved)) for (const { id } of LENTILS) if (saved.includes(id)) this.kept.add(id);
    } catch {
      // Storage blocked, or something else is saved there: start with an empty book.
    }
  }

  get found(): number { return this.kept.size; }
  get full(): boolean { return this.found === LENTILS.length; }

  has(lentil: GoldenLentil): boolean { return this.kept.has(lentil.id); }

  /** The nearest lentil still hidden within `reach` metres of a spot, if there is one. */
  near(x: number, z: number, reach: number): GoldenLentil | null {
    let nearest: GoldenLentil | null = null;
    for (const lentil of LENTILS) {
      const away = Math.hypot(lentil.x - x, lentil.z - z);
      if (away <= reach && !this.has(lentil)) { nearest = lentil; reach = away; }
    }
    return nearest;
  }

  /** Picks up the lentil at (x, z), if you're close enough to one, and fills its page. */
  pickUp(x: number, z: number): GoldenLentil | null {
    const lentil = this.near(x, z, FOUND_WITHIN);
    if (lentil) { this.kept.add(lentil.id); this.save(); }
    return lentil;
  }

  /** Hides them all again. */
  startAgain(): void {
    this.kept.clear();
    this.save();
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify([...this.kept]));
    } catch {
      // Private browsing or full storage: the pages last until this one closes.
    }
  }
}
