import * as THREE from 'three';
import type { BuildingLayer } from './buildings';
import type { MapData } from './data';
import { placeCategory, prettyKind } from './palette';
import type { Picked } from './picking';
import { googleMapsLink, type PlacePins } from './places';
import type { Terrain } from './terrain';
import type { BusLayer, FeedStatus } from './transit/buses';
import type { Arrival } from './transit/predictions';
import { clockTime, pullmanNow } from './transit/schedule';
import { friendlyHours } from './hours';

const BUILDING_KINDS: Record<string, string> = {
  university: 'University building', college: 'College building', school: 'School', dormitory: 'Residence hall',
  stadium: 'Stadium', sports_hall: 'Sports hall', church: 'Church', hospital: 'Hospital', apartments: 'Apartments',
  retail: 'Shops', commercial: 'Business', office: 'Offices', hotel: 'Hotel', museum: 'Museum', public: 'Public building',
};

/** Everything drawn over the map: status pill, route buttons, info cards and the hover tooltip. */
export class Hud {
  private readonly card = document.getElementById('card')!;
  private readonly cardBody = document.getElementById('card-body')!;
  private readonly tooltip = document.getElementById('tooltip')!;
  private readonly status = document.getElementById('status')!;
  private readonly routesNav = document.getElementById('routes')!;
  private readonly highlight: THREE.Mesh;
  private focusedRoute: string | null = null;
  private refreshTimer = 0;
  private openStop = -1;

  private readonly map: MapData;
  private readonly buses: BusLayer;
  private readonly places: PlacePins;
  private readonly buildings: BuildingLayer;

  constructor(map: MapData, buses: BusLayer, places: PlacePins, buildings: BuildingLayer, terrain: Terrain, scene: THREE.Scene) {
    void terrain;
    this.map = map;
    this.buses = buses;
    this.places = places;
    this.buildings = buildings;
    this.highlight = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false }),
    );
    this.highlight.visible = false;
    scene.add(this.highlight);
    document.getElementById('card-close')!.addEventListener('click', () => this.close());
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
  }

  showStatus(status: FeedStatus): void {
    const el = this.status;
    el.className = `status ${status.mode}`;
    let text = 'Loading buses…';
    if (status.mode === 'live') {
      text = status.buses === 0 ? 'Live · no buses running right now'
        : `Live · ${status.buses} ${status.buses === 1 ? 'bus' : 'buses'} on the road`;
      el.title = `Live positions from Pullman Transit, updated ${status.updated.toLocaleTimeString()}`;
    } else if (status.mode === 'scheduled') {
      text = status.buses === 0 ? 'Timetable · no buses scheduled now'
        : `Timetable · ${status.buses} ${status.buses === 1 ? 'bus' : 'buses'}`;
      el.title = 'The live feed isn’t reachable, so buses are shown where the timetable says they should be.';
    }
    el.innerHTML = `<span class="dot"></span><span></span>`;
    el.lastElementChild!.textContent = text;
  }

  showRoutes(): void {
    const nav = this.routesNav;
    nav.replaceChildren();
    const add = (label: string, colour: string | null, routeId: string | null) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (colour) {
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.style.background = colour;
        b.append(chip);
      }
      b.append(label);
      b.setAttribute('aria-pressed', String(this.focusedRoute === routeId));
      b.addEventListener('click', () => {
        this.focusedRoute = this.focusedRoute === routeId ? null : routeId;
        this.buses.focusRoute(this.focusedRoute);
        this.showRoutes();
      });
      nav.append(b);
    };
    add('All routes', null, null);
    for (const r of this.buses.routes) add(r.name, r.color, r.id);
  }

  hover(picked: Picked | null, x: number, y: number): void {
    const label = picked ? this.labelFor(picked) : null;
    document.body.style.cursor = picked ? 'pointer' : '';
    if (!label) {
      this.tooltip.hidden = true;
      return;
    }
    this.tooltip.hidden = false;
    this.tooltip.textContent = label;
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
  }

  open(picked: Picked): void {
    clearInterval(this.refreshTimer);
    this.openStop = picked.kind === 'stop' ? picked.index : -1;
    this.places.highlight(-1);
    this.highlight.visible = false;
    if (picked.kind === 'place') this.showPlace(picked.index);
    else if (picked.kind === 'building') this.showBuilding(picked.index);
    else if (picked.kind === 'stop') {
      const stop = picked.index;
      this.showStop(stop);
      // Fetch live predictions now and every 15 seconds while the card is open.
      const refresh = () => void this.buses.predictions.refresh().then(() => {
        if (!this.card.hidden && this.openStop === stop) this.showStop(stop);
      });
      refresh();
      this.refreshTimer = window.setInterval(refresh, 15_000);
    } else this.showBus(picked.object);
    this.card.hidden = false;
  }

  close(): void {
    clearInterval(this.refreshTimer);
    this.openStop = -1;
    this.card.hidden = true;
    this.places.highlight(-1);
    this.highlight.visible = false;
  }

  private labelFor(picked: Picked): string | null {
    if (picked.kind === 'place') return this.map.places[picked.index].n;
    if (picked.kind === 'building') return this.map.buildings[picked.index].n ?? null;
    if (picked.kind === 'stop') return `Bus stop: ${this.buses.data.stops[picked.index].name}`;
    const info = this.buses.busFor(picked.object);
    return info ? `${info.route?.name ?? 'Bus'}${info.live ? ' (live)' : ''}` : null;
  }

  private showPlace(index: number): void {
    const place = this.map.places[index];
    const category = placeCategory(place.k);
    this.places.highlight(index);
    this.cardBody.replaceChildren(
      heading(place.n),
      kindLine(`${prettyKind(place.k)} · ${category.label}`, category.colour),
      details([['Hours', place.h ? friendlyHours(place.h) : undefined], ['Address', place.a], ['Phone', place.t]]),
      linkButton('See it on Google Maps', googleMapsLink(place.n, place.a)),
      ...(place.w ? [linkButton('Website', place.w, true)] : []),
    );
  }

  private showBuilding(index: number): void {
    const building = this.map.buildings[index];
    const range = this.buildings.ranges[index];
    const source = this.buildings.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const slice = (source.array as Float32Array).slice(range.start * 9, (range.start + range.count) * 9);
    this.highlight.geometry.dispose();
    this.highlight.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(slice, 3));
    this.highlight.visible = true;
    this.cardBody.replaceChildren(
      heading(building.n ?? 'Building'),
      kindLine(BUILDING_KINDS[building.k] ?? 'Building', null),
      linkButton('See it on Google Maps', googleMapsLink(building.n ?? '')),
    );
  }

  private showStop(index: number): void {
    const stop = this.buses.data.stops[index];
    const routes = this.buses.routesAtStop(index);
    const arrivals = this.buses.predictions.upcomingAt(index, 6);
    const list = document.createElement('ul');
    list.className = 'arrivals';
    for (const a of arrivals) list.append(arrivalRow(a, this.buses.routeOfTrip(a.tripIndex)?.name ?? 'Bus', this.buses.routeOfTrip(a.tripIndex)?.color ?? '#999'));

    const note = document.createElement('p');
    note.className = 'note';
    const live = arrivals.filter((a) => a.live).length;
    const updated = secondsAgo(this.buses.predictions.updated ?? undefined);
    note.textContent = live === 0
      ? 'Timetable times. Live times show up here when buses on the way report in.'
      : live === arrivals.length
        ? `Live times from Pullman Transit, updated ${updated}.`
        : `Live times from Pullman Transit, updated ${updated}. The rest are timetable times.`;

    const body: HTMLElement[] = [
      heading(stop.name),
      kindLine(`Bus stop · ${routes.map((r) => r.name).join(', ')}`, '#2f6fd6'),
    ];
    if (arrivals.length) body.push(list, note);
    else body.push(this.noMoreBuses(index));
    this.cardBody.replaceChildren(...body);
  }

  /** "No more buses today. First bus: tomorrow at 7:05 am (Campus Route)." */
  private noMoreBuses(stopIndex: number): HTMLElement {
    const p = document.createElement('p');
    p.className = 'note';
    const next = this.buses.schedule.firstArrivalAfterToday(stopIndex);
    if (!next) {
      p.textContent = 'No buses are scheduled at this stop this week.';
      return p;
    }
    const day = next.daysAhead === 1 ? 'tomorrow' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][next.weekday];
    const route = this.buses.routeOfTrip(next.tripIndex)?.name;
    p.textContent = `No more buses here today. First bus ${day} at ${clockTime(next.seconds)}${route ? ` (${route})` : ''}.`;
    return p;
  }

  private showBus(object: THREE.Object3D): void {
    const info = this.buses.busFor(object);
    if (!info) return;
    const rows: [string, string | undefined][] = [
      ['Heading to', info.headsign && info.headsign !== info.route?.name ? info.headsign : undefined],
      ['Bus', info.label],
      ['Speed', info.speed !== undefined ? `${Math.round(info.speed * 2.237)} mph` : undefined],
      ['Position', info.live ? `Live, ${secondsAgo(info.updated)}` : 'Estimated from the timetable'],
    ];
    this.cardBody.replaceChildren(
      heading(info.route?.name ?? 'Bus'),
      kindLine('Pullman Transit', info.route?.color ?? '#999'),
      details(rows),
    );
  }
}

function heading(text: string): HTMLElement {
  const h = document.createElement('h2');
  h.textContent = text;
  return h;
}

function chip(colour: string): HTMLElement {
  const c = document.createElement('span');
  c.className = 'chip';
  c.style.background = colour;
  c.style.width = c.style.height = '10px';
  c.style.borderRadius = '50%';
  c.style.display = 'inline-block';
  return c;
}

function kindLine(text: string, colour: string | null): HTMLElement {
  const p = document.createElement('p');
  p.className = 'kind';
  if (colour) p.append(chip(colour));
  p.append(text);
  return p;
}

function details(rows: [string, string | undefined][]): HTMLElement {
  const dl = document.createElement('dl');
  for (const [label, value] of rows) {
    if (!value) continue;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.style.whiteSpace = 'pre-line';
    dd.textContent = value;
    dl.append(dt, dd);
  }
  return dl;
}

function linkButton(text: string, href: string, secondary = false): HTMLElement {
  const a = document.createElement('a');
  a.className = secondary ? 'button secondary' : 'button';
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = text;
  return a;
}

/** One line of the stop card: route, then "3 min" with live / late markers. */
function arrivalRow(a: Arrival, routeName: string, routeColour: string): HTMLElement {
  const li = document.createElement('li');
  li.append(chip(routeColour), routeName);
  const when = document.createElement('span');
  when.className = 'when';
  const minutes = Math.round(a.secondsAway / 60);
  const now = pullmanNow();
  const at = now.seconds + a.secondsAway;
  if (a.notStopping) {
    when.textContent = 'Not stopping';
    when.classList.add('not-stopping');
  } else {
    when.textContent = minutes <= 0 ? 'Now' : minutes < 60 ? `${minutes} min` : clockTime(at);
    when.title = `Arrives about ${clockTime(at)}${a.live ? '' : ' (timetable)'}`;
  }
  const tag = document.createElement('span');
  tag.className = a.live ? 'tag live' : 'tag';
  if (a.live && !a.notStopping && a.delay !== undefined && Math.abs(a.delay) >= 120) {
    tag.textContent = `${Math.round(Math.abs(a.delay) / 60)} min ${a.delay > 0 ? 'late' : 'early'}`;
  } else {
    tag.textContent = a.live ? 'live' : 'timetable';
  }
  li.append(when, tag);
  return li;
}

function secondsAgo(date?: Date): string {
  if (!date) return 'just now';
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  return s < 5 ? 'just now' : s < 90 ? `${s} seconds ago` : `${Math.round(s / 60)} minutes ago`;
}
