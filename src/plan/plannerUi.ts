import type { TransitData } from '../data';
import { iconNodes } from '../icons';
import type { SearchIndex } from '../search';
import type { Predictions } from '../transit/predictions';
import { clockTime, pullmanNow } from '../transit/schedule';
import type { PlanLayer } from './planLayer';
import type { Journey, Leg, TripPlanner } from './planner';

/** A start or end point for a trip. */
export interface Endpoint {
  label: string;
  x: number;
  z: number;
}

type When = 'now' | 'leave' | 'arrive';

interface Host {
  /** Shows the planner in the info card; `onClose` runs when the card closes or shows something else. */
  showPanel(root: HTMLElement, onClose: () => void): void;
  flyTo(x: number, z: number, distance?: number): void;
}

/** The "Plan a trip" card: pick a start and an end, see bus options with live times, and the route on the map. */
export class PlannerUi {
  private readonly root = document.createElement('div');
  private readonly fromInput: HTMLInputElement;
  private readonly toInput: HTMLInputElement;
  private readonly whenSelect = document.createElement('select');
  private readonly timeInput = document.createElement('input');
  private readonly results = document.createElement('div');
  private from: Endpoint | null = null;
  private to: Endpoint | null = null;
  private journeys: Journey[] = [];
  private selected = 0;
  private refreshTimer = 0;
  private isOpen = false;
  /** extra choices offered above search results, such as "My location" */
  extraChoices: () => Endpoint[] = () => [];

  constructor(
    private readonly host: Host,
    private readonly planner: TripPlanner,
    private readonly layer: PlanLayer,
    private readonly search: SearchIndex,
    private readonly data: TransitData,
    private readonly predictions: Predictions,
  ) {
    this.root.className = 'planner';
    const title = document.createElement('h2');
    title.textContent = 'Plan a trip';
    this.fromInput = this.field('From', 'Start: a place, building or stop', (e) => { this.from = e; this.replan(); });
    this.toInput = this.field('To', 'Where to?', (e) => { this.to = e; this.replan(); });
    const swap = document.createElement('button');
    swap.type = 'button';
    swap.className = 'swap';
    swap.title = 'Swap start and end';
    swap.setAttribute('aria-label', 'Swap start and end');
    swap.textContent = '⇅';
    swap.addEventListener('click', () => {
      [this.from, this.to] = [this.to, this.from];
      this.fromInput.value = this.from?.label ?? '';
      this.toInput.value = this.to?.label ?? '';
      this.replan();
    });
    const fields = document.createElement('div');
    fields.className = 'planner-fields';
    fields.append(this.fromInput.closest('.planner-field')!, this.toInput.closest('.planner-field')!, swap);

    const when = document.createElement('div');
    when.className = 'planner-when';
    for (const [value, label] of [['now', 'Leave now'], ['leave', 'Leave at'], ['arrive', 'Arrive by']]) {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      this.whenSelect.append(o);
    }
    this.whenSelect.setAttribute('aria-label', 'When');
    this.timeInput.type = 'time';
    this.timeInput.setAttribute('aria-label', 'Time');
    this.timeInput.hidden = true;
    this.whenSelect.addEventListener('change', () => {
      this.timeInput.hidden = this.whenSelect.value === 'now';
      if (!this.timeInput.value) {
        const s = Math.ceil(pullmanNow().seconds / 900) * 900 + 900;
        this.timeInput.value = `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
      }
      this.replan();
    });
    this.timeInput.addEventListener('change', () => this.replan());
    when.append(this.whenSelect, this.timeInput);

    this.results.className = 'planner-results';
    this.results.setAttribute('aria-live', 'polite');
    this.root.append(title, fields, when, this.results);
  }

  open(set: { from?: Endpoint; to?: Endpoint } = {}): void {
    if (set.from) { this.from = set.from; this.fromInput.value = set.from.label; }
    if (set.to) { this.to = set.to; this.toInput.value = set.to.label; }
    this.isOpen = true;
    this.host.showPanel(this.root, () => this.closed());
    this.replan();
    clearInterval(this.refreshTimer);
    // Keep live times fresh while the planner is open.
    this.refreshTimer = window.setInterval(() => {
      void this.predictions.refresh().then(() => {
        if (!this.isOpen) return;
        this.dropMissed();
        this.renderResults();
      });
    }, 30_000);
    void this.predictions.refresh().then(() => { if (this.isOpen) this.renderResults(); });
    if (!this.from) this.fromInput.focus();
    else if (!this.to) this.toInput.focus();
  }

  private closed(): void {
    this.isOpen = false;
    clearInterval(this.refreshTimer);
    this.layer.clear();
  }

  /** A labelled search box with suggestions underneath. */
  private field(label: string, placeholder: string, pick: (e: Endpoint) => void): HTMLInputElement {
    const wrap = document.createElement('div');
    wrap.className = 'planner-field';
    const name = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = placeholder;
    input.autocomplete = 'off';
    name.append(label, input);
    const list = document.createElement('ul');
    list.className = 'suggestions';
    list.setAttribute('role', 'listbox');
    const choose = (e: Endpoint) => {
      input.value = e.label;
      list.replaceChildren();
      pick(e);
    };
    const suggest = () => {
      const q = input.value.trim();
      const items: Endpoint[] = [...this.extraChoices(), ...this.search.search(q, 6)];
      const shown = q ? items.filter((e, i) => i >= this.extraChoices().length || e.label.toLowerCase().includes(q.toLowerCase())) : this.extraChoices();
      list.replaceChildren(...shown.map((e) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = e.label;
        if ('detail' in e && typeof e.detail === 'string') {
          const d = document.createElement('small');
          d.textContent = e.detail;
          b.append(d);
        }
        // mousedown, so it happens before the box loses focus and the list closes.
        b.addEventListener('mousedown', (ev) => { ev.preventDefault(); choose(e); });
        b.addEventListener('click', () => choose(e));
        li.append(b);
        return li;
      }));
    };
    input.addEventListener('input', suggest);
    input.addEventListener('focus', suggest);
    input.addEventListener('blur', () => setTimeout(() => list.replaceChildren(), 150));
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        const first = list.querySelector('button');
        if (first) { ev.preventDefault(); first.click(); }
      }
    });
    wrap.append(name, list);
    return input;
  }

  /**
   * With "Leave now", options you've already missed drop off as time goes
   * by, and the next ones take their place, without moving the map.
   */
  private dropMissed(): void {
    if (this.whenSelect.value !== 'now' || !this.from || !this.to) return;
    const now = pullmanNow().seconds;
    if (!this.journeys.some((j) => j.leave < now - MISSED_AFTER)) return;
    const kept = this.journeys[this.selected];
    this.journeys = this.planner.plan(this.from, this.to, { leaveAt: new Date() });
    const same = kept ? this.journeys.findIndex((j) => j.leave === kept.leave && j.arrive === kept.arrive) : -1;
    this.selected = Math.max(0, same);
    const journey = this.journeys[this.selected];
    if (journey) this.layer.show(journey, this.from, this.to);
    else this.layer.clear();
  }

  private replan(): void {
    this.selected = 0;
    this.journeys = [];
    if (this.from && this.to) {
      const mode = this.whenSelect.value as When;
      let date = new Date();
      if (mode !== 'now' && this.timeInput.value) {
        const [h, m] = this.timeInput.value.split(':').map(Number);
        date = new Date(Date.now() + (h * 3600 + m * 60 - pullmanNow().seconds) * 1000);
      }
      this.journeys = this.planner.plan(this.from, this.to, mode === 'arrive' ? { arriveBy: date } : { leaveAt: date });
    }
    this.renderResults();
    this.showOnMap();
  }

  private showOnMap(): void {
    const journey = this.journeys[this.selected];
    if (!journey || !this.from || !this.to) {
      this.layer.clear();
      return;
    }
    this.layer.show(journey, this.from, this.to);
    // Pull back far enough to see the whole trip.
    const xs = [this.from.x, this.to.x], zs = [this.from.z, this.to.z];
    for (const leg of journey.legs) if (leg.kind === 'walk') for (let i = 0; i < leg.points.length; i += 2) { xs.push(leg.points[i]); zs.push(leg.points[i + 1]); }
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ);
    this.host.flyTo((minX + maxX) / 2, (minZ + maxZ) / 2, clamp(span * 0.95, 250, 3500));
  }

  private renderResults(): void {
    if (!this.from || !this.to) {
      this.results.replaceChildren(note('Choose where you’re starting and where you’re going.'));
      return;
    }
    if (!this.journeys.length) {
      this.results.replaceChildren(note('No buses get there at that time, and it’s too far to walk. Try another time.'));
      return;
    }
    const list = document.createElement('ol');
    list.className = 'journeys';
    this.journeys.forEach((j, i) => {
      const li = document.createElement('li');
      const summary = document.createElement('button');
      summary.type = 'button';
      summary.className = 'journey-summary';
      summary.setAttribute('aria-expanded', String(i === this.selected));
      const minutes = Math.round((j.arrive - j.leave) / 60);
      const top = document.createElement('span');
      top.className = 'journey-times';
      top.textContent = `${this.leaveText(j)} → ${clockTime(j.arrive)}`;
      top.title = `Leave at ${clockTime(j.leave)}, arrive about ${clockTime(j.arrive)}`;
      const length = document.createElement('span');
      length.className = 'journey-length';
      length.textContent = `${minutes} min`;
      const chips = document.createElement('span');
      chips.className = 'journey-legs';
      for (const leg of j.legs) chips.append(this.legChip(leg));
      summary.append(top, length, chips);
      summary.addEventListener('click', () => {
        this.selected = i;
        this.renderResults();
        this.showOnMap();
      });
      li.append(summary);
      if (i === this.selected) li.append(this.steps(j));
      list.append(li);
    });
    this.results.replaceChildren(list);
  }

  private leaveText(j: Journey): string {
    return leaveWords(j.leave, pullmanNow().seconds, this.whenSelect.value === 'now');
  }

  private legChip(leg: Leg): HTMLElement {
    const span = document.createElement('span');
    if (leg.kind === 'walk') {
      span.className = 'leg-walk';
      span.append(...iconNodes(`🚶 ${Math.max(1, Math.round(leg.seconds / 60))}`));
      span.title = `Walk ${Math.round(leg.seconds / 60)} min`;
    } else {
      const route = this.routeOf(leg.tripIndex);
      span.className = 'leg-bus';
      span.textContent = route?.short ?? 'Bus';
      span.style.background = route?.color ?? '#555';
      span.style.color = route?.textColor ?? '#fff';
    }
    return span;
  }

  /** Step-by-step directions for one option. */
  private steps(j: Journey): HTMLElement {
    const ol = document.createElement('ol');
    ol.className = 'journey-steps';
    const stops = this.data.stops;
    for (const leg of j.legs) {
      const li = document.createElement('li');
      if (leg.kind === 'walk') {
        li.className = 'step-walk';
        const toStop = stops.find((s) => s === leg.to);
        const where = toStop ? `${toStop.name} stop` : leg.to === this.to ? this.to.label : 'your stop';
        li.append(text('strong', `Walk ${distance(leg.metres)} to ${where}`), text('span', ` · ${Math.max(1, Math.round(leg.seconds / 60))} min`));
        const named = leg.steps.filter((s) => s.metres >= 40);
        if (named.length > 1 || named.some((s) => s.name)) {
          const sub = document.createElement('ul');
          sub.className = 'street-steps';
          for (const s of named) sub.append(text('li', `${s.name ? `Along ${s.name}` : 'Along a path'} · ${distance(s.metres)}`));
          li.append(sub);
        }
      } else {
        const trip = this.data.trips[leg.tripIndex];
        const route = this.routeOf(leg.tripIndex);
        const board = stops[trip.times[leg.boardIndex][0]], alight = stops[trip.times[leg.alightIndex][0]];
        li.className = 'step-bus';
        li.style.setProperty('--route', route?.color ?? '#555');
        const live = this.predictions.forTripStop(leg.tripIndex, leg.boardIndex);
        const status = !live.live ? 'timetable'
          : live.notStopping ? 'not stopping here'
            : live.delay !== undefined && Math.abs(live.delay) >= 120 ? `${Math.round(Math.abs(live.delay) / 60)} min ${live.delay > 0 ? 'late' : 'early'}` : 'on time';
        const tag = text('span', status);
        tag.className = live.live ? 'tag live' : 'tag';
        li.append(
          text('strong', `${route?.name ?? 'Bus'} at ${clockTime(leg.start)}`), text('span', ` from ${board.name} `), tag,
          text('div', `Ride ${leg.alightIndex - leg.boardIndex} ${leg.alightIndex - leg.boardIndex === 1 ? 'stop' : 'stops'}, get off at ${alight.name} at ${clockTime(leg.end)}`),
        );
      }
      ol.append(li);
    }
    const end = text('li', `Arrive at ${this.to?.label ?? 'your destination'} about ${clockTime(j.arrive)}`);
    end.className = 'step-end';
    ol.append(end);
    return ol;
  }

  private routeOf(tripIndex: number) {
    const id = this.data.trips[tripIndex].route;
    return this.data.routes.find((r) => r.id === id);
  }
}

/** A minute's grace before an option you'd have to have left for counts as missed. */
const MISSED_AFTER = 60;

/**
 * When to set off: "Leave now", "Leave in 4 min" while the planner
 * is set to leave now, or "Leave by 12:05 pm" for a time chosen ahead.
 */
export function leaveWords(leave: number, now: number, leavingNow: boolean): string {
  const wait = Math.round((leave - now) / 60);
  if (leavingNow && wait <= 0) return 'Leave now';
  if (leavingNow && wait < 60) return `Leave in ${wait} min`;
  return `Leave by ${clockTime(leave)}`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function text(tag: string, content: string): HTMLElement {
  const el = document.createElement(tag);
  el.textContent = content;
  return el;
}

function note(content: string): HTMLElement {
  const p = text('p', content);
  p.className = 'note';
  return p;
}

/** "300 ft" or "0.4 mi". */
function distance(metres: number): string {
  return metres < 160 ? `${Math.max(50, Math.round((metres * 3.281) / 50) * 50)} ft` : `${(metres / 1609.34).toFixed(1)} mi`;
}
