import type { BusLayer } from './transit/buses';
import type { StreetGraph } from './plan/streets';
import { WALK_SPEED } from './plan/streets';
import { clockTime, noBusesWords, pullmanNow } from './transit/schedule';
import { leaveFor, tooSoon } from './transit/catchBus';

interface Host {
  showPanel(root: HTMLElement, onClose: () => void): void;
  openStop(index: number): void;
}

const NEARBY_STOPS = 4;
const WALK_LIMIT_METRES = 1600;

/** The "Near you" card: the closest bus stops by walking time, with their next buses. */
export class NearbyStops {
  private readonly root = document.createElement('div');
  private timer = 0;

  constructor(private readonly host: Host, private readonly buses: BusLayer, private readonly streets: StreetGraph) {
    this.root.className = 'nearby';
  }

  /** Lists stops near a spot (x, z) on the map. */
  open(x: number, z: number): void {
    const show = () => this.render(x, z);
    show();
    this.host.showPanel(this.root, () => clearInterval(this.timer));
    clearInterval(this.timer);
    void this.buses.predictions.refresh().then(show);
    this.timer = window.setInterval(() => void this.buses.predictions.refresh().then(show), 30_000);
  }

  /** A message instead of the list, when we couldn't find you. */
  message(title: string, text: string): void {
    clearInterval(this.timer);
    const h = document.createElement('h2');
    h.textContent = title;
    const p = document.createElement('p');
    p.className = 'note';
    p.textContent = text;
    this.root.replaceChildren(h, p);
    this.host.showPanel(this.root, () => {});
  }

  private render(x: number, z: number): void {
    const walk = this.streets.walkFrom(x, z, WALK_LIMIT_METRES);
    const stops = this.buses.data.stops;
    // Stops on each side of a street share a name; keep the closer one of each.
    const best = new Map<string, { index: number; metres: number }>();
    stops.forEach((stop, index) => {
      if (Math.hypot(stop.x - x, stop.z - z) > WALK_LIMIT_METRES) return;
      const metres = walk.metresTo(stop.x, stop.z);
      if (!Number.isFinite(metres)) return;
      const current = best.get(stop.name);
      if (!current || metres < current.metres) best.set(stop.name, { index, metres });
    });
    const nearest = [...best.values()].sort((a, b) => a.metres - b.metres).slice(0, NEARBY_STOPS);

    const h = document.createElement('h2');
    h.textContent = 'Bus stops near you';
    const list = document.createElement('ul');
    list.className = 'nearby-stops';
    const now = pullmanNow();
    for (const { index, metres } of nearest) {
      const stop = stops[index];
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      const name = document.createElement('strong');
      name.textContent = stop.name;
      const walkText = document.createElement('small');
      walkText.textContent = `${Math.max(1, Math.round(metres / WALK_SPEED / 60))} min walk`;
      button.append(name, walkText);
      const next = document.createElement('span');
      next.className = 'nearby-next';
      // A few extra buses, in case the next ones come too soon to walk to.
      const upcoming = this.buses.predictions.upcomingAt(index, 6).filter((a) => !a.notStopping);
      const arrivals = upcoming.slice(0, 3);
      const walkSeconds = metres / WALK_SPEED;
      if (!arrivals.length) {
        const { ranToday, next: later } = this.buses.schedule.laterService(index);
        next.textContent = noBusesWords(ranToday, later);
      }
      const when = (secondsAway: number) => {
        const minutes = Math.round(secondsAway / 60);
        return minutes <= 0 ? 'now' : minutes < 60 ? `${minutes} min` : clockTime(now.seconds + secondsAway);
      };
      for (const a of arrivals) {
        const route = this.buses.routeOfTrip(a.tripIndex);
        const item = document.createElement('span');
        item.className = 'nearby-bus';
        const dot = document.createElement('i');
        dot.style.background = route?.color ?? '#999';
        item.append(dot, `${route?.name ?? 'Bus'} ${when(a.secondsAway)}${a.live ? ' •' : ''}`);
        item.title = a.live ? 'Live time' : 'Timetable time';
        if (tooSoon(a.secondsAway, walkSeconds)) {
          item.classList.add('missed');
          item.title += ': too soon to walk there';
        }
        next.append(item);
      }
      button.append(next);
      // "Leave in 4 min for the Blue, due in 10 min": the walk worked out for you.
      const catchable = leaveFor(upcoming.map((a) => a.secondsAway), walkSeconds);
      if (catchable && catchable.leaveIn < 3600) {
        const bus = upcoming[catchable.bus];
        const route = this.buses.routeOfTrip(bus.tripIndex)?.name ?? 'bus';
        const minutes = Math.round(bus.secondsAway / 60);
        const due = minutes < 60 ? `due in ${minutes} min` : `due at ${clockTime(now.seconds + bus.secondsAway)}`;
        const leave = document.createElement('span');
        leave.className = 'nearby-leave';
        const leaveMinutes = Math.floor(catchable.leaveIn / 60);
        if (leaveMinutes <= 0) {
          leave.classList.add('now');
          leave.textContent = `Leave now for the ${route}, ${due}`;
        } else {
          leave.textContent = `Leave in ${leaveMinutes} min for the ${route}, ${due}`;
        }
        button.append(leave);
      }
      button.addEventListener('click', () => this.host.openStop(index));
      li.append(button);
      list.append(li);
    }
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = nearest.length
      ? '• marks a live time. Leave times allow a minute to spare; faded buses come too soon to walk to. Your location stays on your device.'
      : 'No bus stops within a 20-minute walk. Your location stays on your device.';
    this.root.replaceChildren(h, ...(nearest.length ? [list] : []), note);
  }
}
