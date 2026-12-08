import type { MapData, TransitData } from './data';

/** One stop on the tour: a building, place or bus stop found by name, or a fixed spot. */
interface TourStop {
  title: string;
  text: string;
  /** what to look at */
  at: { building: string } | { place: string } | { stop: string } | { x: number; z: number };
  /** how far away the camera sits, in metres */
  distance: number;
}

const TOUR: TourStop[] = [
  {
    title: 'Welcome to Pullman',
    text: 'Pullman sits in the rolling wheat hills of the Palouse in southeast Washington. Downtown is in the valley to the west, and Washington State University covers the hill to the east.',
    at: { x: 450, z: 0 }, distance: 2600,
  },
  {
    title: 'Downtown',
    text: 'Pullman began as Three Forks, where creeks meet the South Fork of the Palouse River. Main Street now has cafés, restaurants and shops.',
    at: { x: -230, z: 40 }, distance: 650,
  },
  {
    title: 'Pullman Depot Heritage Center',
    text: "The town's old railroad depot, now a small heritage centre about Pullman's railroad days.",
    at: { place: 'Pullman Depot Heritage Center' }, distance: 320,
  },
  {
    title: 'Transfer Station',
    text: 'Several bus routes meet here. Tap any bus on the map to see where it is going, or use Plan a trip to find the best one.',
    at: { stop: 'Transfer Station' }, distance: 380,
  },
  {
    title: 'Bryan Hall',
    text: 'Bryan Hall and its clock tower are one of the best-known sights on the Washington State University campus.',
    at: { building: 'Bryan Hall' }, distance: 260,
  },
  {
    title: 'Holland and Terrell Libraries',
    text: "Joined together in the middle of campus, these are WSU's main libraries.",
    at: { building: 'Terrell Library' }, distance: 330,
  },
  {
    title: 'Compton Union Building',
    text: 'The CUB is the student union: places to eat, space to study and the campus bookstore.',
    at: { building: 'Compton Union Building' }, distance: 330,
  },
  {
    title: 'Martin Stadium',
    text: 'Home of Washington State Cougars football.',
    at: { building: 'Martin Stadium' }, distance: 520,
  },
  {
    title: 'The bronze cougar',
    text: "A bronze statue of WSU's mascot, the cougar.",
    at: { place: 'Cougar Bronze Statue' }, distance: 200,
  },
  {
    title: 'Beasley Coliseum',
    text: 'Cougar basketball, concerts and graduation ceremonies happen here.',
    at: { building: 'Beasley Coliseum' }, distance: 480,
  },
  {
    title: "Ferdinand's Ice Cream Shoppe",
    text: 'Ice cream made at the WSU Creamery, and Cougar Gold cheese in a can. That\'s the end of the tour. Enjoy exploring!',
    at: { place: "Ferdinand's Ice Cream Shoppe" }, distance: 260,
  },
];

interface Host {
  showPanel(root: HTMLElement, onClose: () => void): void;
  flyTo(x: number, z: number, distance: number): void;
  /** Slowly circles the camera around what it's looking at, or stops. */
  orbit(on: boolean): void;
  onLink(hash: string | null): void;
}

/** A short guided flight around Pullman's landmarks, with a sentence or two about each. */
export class Tour {
  private readonly root = document.createElement('div');
  private readonly stops: (TourStop & { x: number; z: number })[];
  private step = 0;
  private running = false;

  constructor(private readonly host: Host, map: MapData, transit: TransitData) {
    this.root.className = 'tour';
    this.stops = TOUR.flatMap((stop) => {
      const spot = locate(stop.at, map, transit);
      return spot ? [{ ...stop, ...spot }] : [];
    });
    addEventListener('keydown', (event) => {
      if (!this.running || event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight') this.go(this.step + 1);
      else if (event.key === 'ArrowLeft') this.go(this.step - 1);
    });
  }

  start(): void {
    this.running = true;
    this.host.showPanel(this.root, () => this.stopped());
    this.go(0);
  }

  private go(step: number): void {
    if (step < 0 || step >= this.stops.length) return;
    this.step = step;
    const stop = this.stops[step];
    this.render();
    this.host.flyTo(stop.x, stop.z, stop.distance);
    this.host.orbit(true);
    this.host.onLink('#tour');
  }

  private stopped(): void {
    this.running = false;
    this.host.orbit(false);
  }

  private render(): void {
    const stop = this.stops[this.step];
    const count = document.createElement('p');
    count.className = 'tour-count';
    count.textContent = `Pullman tour · ${this.step + 1} of ${this.stops.length}`;
    const h = document.createElement('h2');
    h.textContent = stop.title;
    const p = document.createElement('p');
    p.className = 'tour-text';
    p.textContent = stop.text;
    const buttons = document.createElement('div');
    buttons.className = 'tour-buttons';
    const back = button('Back', 'button secondary', () => this.go(this.step - 1));
    back.disabled = this.step === 0;
    const last = this.step === this.stops.length - 1;
    const next = button(last ? 'Start again' : 'Next', 'button', () => this.go(last ? 0 : this.step + 1));
    buttons.append(back, next);
    this.root.replaceChildren(count, h, p, buttons);
    next.focus({ preventScroll: true });
  }
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

function locate(at: TourStop['at'], map: MapData, transit: TransitData): { x: number; z: number } | null {
  if ('x' in at) return at;
  if ('place' in at) {
    const place = map.places.find((p) => p.n === at.place);
    return place ? { x: place.x, z: place.z } : null;
  }
  if ('stop' in at) {
    const stop = transit.stops.find((s) => s.name === at.stop);
    return stop ? { x: stop.x, z: stop.z } : null;
  }
  const building = map.buildings.find((b) => b.n === at.building);
  if (!building) return null;
  let x = 0, z = 0;
  const n = building.p.length / 2;
  for (let i = 0; i < building.p.length; i += 2) { x += building.p[i]; z += building.p[i + 1]; }
  return { x: x / n, z: z / n };
}
