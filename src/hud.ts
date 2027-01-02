import * as THREE from 'three';
import { BuildingGlow } from './buildingGlow';
import type { BuildingLayer } from './buildings';
import type { MapData, TransitRoute } from './data';
import { iconNodes, setIconText } from './icons';
import { placeCategory, prettyKind } from './palette';
import type { Picked } from './picking';
import type { TappedBuilding } from './tappedBuilding';
import { googleMapsLink, type PlacePins } from './places';
import type { Terrain } from './terrain';
import type { BusLayer, FeedStatus } from './transit/buses';
import { effectLabel, type StopAlertReason } from './transit/alerts';
import { ON_TIME_WITHIN, punctuality } from './transit/punctuality';
import { typingIn } from './keyboardMap';
import { leaveAdvice, walkMinutes } from './transit/catchBus';
import type { ServiceAlert } from './transit/gtfsRealtime';
import type { Arrival } from './transit/predictions';
import { WEEKDAYS, clockTime, noBusesWords, pullmanNow } from './transit/schedule';
import { friendlyHours, openingLine } from './hours';
import type { ResultStatus } from './searchBox';
import type { Shared, ShareLinks } from './share';
import { MyStops, savedFirst } from './myStops';
import { RouteLinesSetting } from './routeLines';
import { closeStops, stopsNear } from './transit/closeStops';
import { WALK_SPEED } from './plan/streets';
import type { BusAlertWatcher } from './busAlertWatcher';
import { ALERT_LEAD, canAlert } from './transit/busAlert';

/** Buses due at an open stop within this many seconds get a tag on the map. */
const TAG_WITHIN = 45 * 60;

/** How many of a bus's next stops its card lists. */
const NEXT_STOPS = 5;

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
  private readonly alertsPill = document.getElementById('alerts-pill') as HTMLButtonElement;
  private showingAlerts = false;
  private openRouteId: string | null = null;
  private readonly routeButtons = new Map<string, HTMLButtonElement>();
  /** runs when a custom panel (the trip planner) stops being shown */
  private panelClosed: (() => void) | null = null;
  /** Called when someone taps "Directions" on a card. */
  onDirections?: (to: { label: string; x: number; z: number }) => void;
  /** Called to glide the view to a spot, e.g. a stop picked from a route's list. */
  onFlyTo?: (x: number, z: number, distance?: number) => void;
  /** Called when someone taps "Follow this bus". */
  onFollow?: (bus: THREE.Object3D) => void;
  onUnfollow?: () => void;
  /** Seconds to walk from your location (after Near me) to a spot, or null when we don't know where you are or it's too far. */
  walkFromYou?: (x: number, z: number) => number | null;
  /** Esc pressed with no card open (and not in a text box). */
  onEscapeWithNoCard?: () => void;
  /** Whether the map is following this bus right now. */
  isFollowing?: (bus: THREE.Object3D) => boolean;
  /** "Tell me when it's close" alerts, offered on each bus coming to a stop. */
  busAlerts?: BusAlertWatcher;
  /** Called with the share link ("#stop=…") for what the card shows, or null when it shows nothing shareable. */
  onLink?: (hash: string | null) => void;
  links: ShareLinks | null = null;
  /** Stops saved on this device, shown on the "My stops" card. */
  readonly myStops = new MyStops();
  private readonly highlight = new BuildingGlow();
  private focusedRoute: string | null = null;
  private readonly routeLines = new RouteLinesSetting();
  private refreshTimer = 0;
  /** Where keyboard focus was before the card opened, to go back to when it closes. */
  private returnFocus: HTMLElement | null = null;
  private openStop = -1;
  private openBus: THREE.Object3D | null = null;

  private readonly map: MapData;
  private readonly buses: BusLayer;
  private readonly places: PlacePins;
  private readonly buildings: BuildingLayer;

  constructor(map: MapData, buses: BusLayer, places: PlacePins, buildings: BuildingLayer, private readonly tapped: TappedBuilding, terrain: Terrain, scene: THREE.Scene) {
    void terrain;
    this.map = map;
    this.buses = buses;
    this.places = places;
    this.buildings = buildings;
    scene.add(this.highlight);
    buses.showRouteLines(this.routeLines.shown);
    document.getElementById('card-close')!.addEventListener('click', () => this.close());
    this.alertsPill.addEventListener('click', () => this.openAlerts());
    buses.alerts.onChange = () => this.alertsChanged();
    // Alerts expire on their own, so check again every minute.
    setInterval(() => this.alertsChanged(), 60_000);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      // With a card open, Esc closes it; press again (with nothing open) to stop following a bus.
      const cardWasOpen = !this.card.hidden;
      this.close();
      if (!cardWasOpen && !typingIn(e.target)) this.onEscapeWithNoCard?.();
    });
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
    const withAlerts = this.buses.alerts.affectedRoutes();
    this.routeButtons.clear();
    const add = (label: string, colour: string | null, routeId: string | null) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (routeId) this.routeButtons.set(routeId, b);
      if (routeId && withAlerts.has(routeId)) {
        b.classList.add('has-alert');
        b.title = 'This route has a service alert';
      }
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
        if (this.focusedRoute) this.openRoute(this.focusedRoute);
        else if (this.openRouteId) this.close();
      });
      nav.append(b);
    };
    nav.append(this.routeLinesButton());
    add('All routes', null, null);
    for (const r of this.buses.routes) add(r.name, r.color, r.id);
    this.markRunningRoutes();
  }

  /** Switches the coloured route lines on or off (buses and stops stay), and remembers it on this device. */
  toggleRouteLines(): void {
    const shown = !this.buses.routeLinesShown;
    this.routeLines.shown = shown;
    this.buses.showRouteLines(shown);
    const button = this.routesNav.querySelector<HTMLButtonElement>('.route-lines-toggle');
    if (button) this.markRouteLinesButton(button);
  }

  private routeLinesButton(): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'route-lines-toggle';
    const icon = document.createElement('span');
    icon.className = 'line-icon';
    icon.setAttribute('aria-hidden', 'true');
    b.append(icon, 'Route lines');
    b.addEventListener('click', () => this.toggleRouteLines());
    this.markRouteLinesButton(b);
    return b;
  }

  private markRouteLinesButton(b: HTMLButtonElement): void {
    const shown = this.buses.routeLinesShown;
    b.setAttribute('aria-pressed', String(shown));
    b.title = shown ? 'Hide the coloured route lines (B). Buses and stops stay.' : 'Show the coloured route lines (B)';
  }

  /**
   * Dims the chips of routes that aren't running now (at night, or a
   * weekend-only route on a weekday), with when their next bus is.
   */
  markRunningRoutes(): void {
    for (const [routeId, b] of this.routeButtons) {
      const { running, next } = this.buses.schedule.routeStatus(routeId);
      const idle = !running && this.buses.busCountOn(routeId) === 0;
      b.classList.toggle('not-running', idle);
      const alert = b.classList.contains('has-alert') ? 'This route has a service alert. ' : '';
      if (!idle) {
        b.title = alert.trim();
        b.removeAttribute('aria-description');
        continue;
      }
      const day = !next ? '' : next.daysAhead === 0 ? 'today' : next.daysAhead === 1 ? 'tomorrow' : WEEKDAYS[next.weekday];
      const words = `Not running now.${next ? ` Next bus ${day} at ${clockTime(next.first)}.` : ''}`;
      b.title = alert + words;
      b.setAttribute('aria-description', words);
    }
  }

  hover(picked: Picked | null, x: number, y: number): void {
    const label = picked ? this.labelFor(picked) : null;
    document.body.style.cursor = picked ? 'pointer' : '';
    if (!label) {
      this.tooltip.hidden = true;
      return;
    }
    this.tooltip.hidden = false;
    this.tooltip.replaceChildren(label);
    // A second line, as in search: whether a shop is open, or when a stop's next bus comes.
    const status = picked && (picked.kind === 'place' || picked.kind === 'stop') ? this.statusOf(picked.kind, picked.index) : null;
    if (status) {
      const line = document.createElement('span');
      line.className = `tooltip-status is-${status.tone}`;
      line.textContent = status.text;
      this.tooltip.append(line);
    }
    this.tooltip.style.left = `${x}px`;
    this.tooltip.style.top = `${y}px`;
  }

  /** Redraws an open stop card (e.g. after a bus alert is set or goes off). */
  refreshOpenCard(): void {
    if (!this.card.hidden && this.openStop >= 0 && !this.showingAlerts) this.showStop(this.openStop);
  }

  /** Shows the alerts button, paints affected stops and refreshes any open card. */
  private alertsChanged(): void {
    const alerts = this.buses.alerts;
    const count = alerts.active().length;
    this.alertsPill.hidden = count === 0;
    this.alertsPill.textContent = `${count} service ${count === 1 ? 'alert' : 'alerts'}`;
    this.buses.markAlertStops(alerts.affectedStops());
    this.showRoutes();
    if (this.card.hidden) return;
    if (this.showingAlerts) this.showAlerts();
    else if (this.openStop >= 0) this.showStop(this.openStop);
    else if (this.openRouteId) this.showRoute(this.openRouteId);
  }

  /** Highlights a route, as if its chip had been tapped, and opens its card. */
  focusRoute(routeId: string): void {
    this.focusedRoute = routeId;
    this.buses.focusRoute(routeId);
    this.showRoutes();
    this.openRoute(routeId);
  }

  /** The route card: when it runs today, how often, its alerts and its stops. */
  openRoute(routeId: string): void {
    this.resetCard();
    this.openRouteId = routeId;
    this.showRoute(routeId);
    this.revealCard();
    this.linkTo({ kind: 'route', id: routeId });
  }

  private showRoute(routeId: string): void {
    const route = this.buses.data.routes.find((r) => r.id === routeId);
    if (!route) return;
    const schedule = this.buses.schedule;
    const today = schedule.routeDay(routeId, pullmanNow());
    const now = pullmanNow().seconds;
    const service = document.createElement('p');
    service.className = 'route-service';
    if (today && now <= today.last) {
      service.textContent = `Today ${clockTime(today.first)} to ${clockTime(today.last)}${today.everyMinutes ? `, about every ${today.everyMinutes} minutes` : ''}.`;
    } else {
      const next = schedule.nextRouteDay(routeId);
      const day = !next ? '' : next.daysAhead === 1 ? 'tomorrow' : WEEKDAYS[next.weekday];
      service.textContent = `${today ? 'No more buses today.' : 'No buses today.'}${next ? ` Next bus ${day} at ${clockTime(next.first)}.` : ''}`;
    }
    const outLine = document.createElement('p');
    outLine.className = 'note';
    const busList = document.createElement('ul');
    busList.className = 'arrivals next-stops route-buses';
    const routeStops = schedule.routeStops(routeId);
    const fillBuses = () => this.fillRouteBuses(routeId, routeStops, outLine, busList);
    fillBuses();

    const alerts = this.buses.alerts.active().filter((a) => a.routes.includes(routeId));
    const stops = document.createElement('ol');
    stops.className = 'route-stops';
    stops.style.setProperty('--route', route.color);
    const rows: { index: number; li: HTMLElement; when: HTMLElement }[] = [];
    for (const index of routeStops) {
      const stop = this.buses.data.stops[index];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = stop.name;
      // Your saved stops get the same gold star as on the map, so you can spot yours along the route.
      if (this.myStops.has(stop.id)) markSaved(b, stop.name);
      b.addEventListener('click', () => {
        this.onFlyTo?.(stop.x, stop.z);
        this.open({ kind: 'stop', index });
      });
      const when = document.createElement('span');
      when.className = 'route-stop-next';
      li.append(b, when);
      stops.append(li);
      rows.push({ index, li, when });
    }
    // When this route's next bus reaches each stop; a stop it's pulling up to is marked.
    const fillTimes = () => {
      for (const row of rows) {
        const next = this.buses.predictions.upcomingAt(row.index, 8)
          .find((a) => !a.notStopping && this.buses.data.trips[a.tripIndex].route === routeId);
        const minutes = next ? Math.round(next.secondsAway / 60) : null;
        row.when.textContent = minutes === null ? '' : minutes <= 0 ? 'Now'
          : minutes < 60 ? `${minutes} min` : clockTime(pullmanNow().seconds + next!.secondsAway);
        row.when.title = next ? `Next ${route.name} bus${next.live ? ' (live)' : ' (timetable)'}` : '';
        row.li.classList.toggle('bus-here', minutes !== null && minutes <= 1);
      }
    };
    fillTimes();
    const refresh = () => { fillBuses(); fillTimes(); };
    const stopsHeading = document.createElement('h3');
    stopsHeading.textContent = 'Stops and next bus';
    this.cardBody.replaceChildren(
      heading(route.name),
      kindLine('Pullman Transit bus route', route.color),
      service,
      outLine,
      busList,
      ...alerts.map((a) => alertBlock(a, null, false)),
      this.shareButton(`${route.name} route`),
      stopsHeading,
      stops,
    );
    this.keepTimesCurrent(stops, refresh);
  }

  /**
   * "2 buses on this route right now", then each bus in the order it runs
   * along the route: its next stop, when it gets there and whether it's late.
   * Tapping one goes to it and opens its card.
   */
  private fillRouteBuses(routeId: string, routeStops: number[], outLine: HTMLElement, list: HTMLElement): void {
    const buses = this.buses.busesOn(routeId).map((object) => ({
      object,
      info: this.buses.busFor(object),
      next: this.buses.nextStops(object, 1)[0],
    }));
    const along = (b: (typeof buses)[number]) => {
      const i = b.next ? routeStops.indexOf(b.next.stopIndex) : -1;
      return i < 0 ? Infinity : i;
    };
    buses.sort((a, b) => along(a) - along(b));
    const fromTimetable = this.buses.status.mode === 'live' ? '' : ' (from the timetable)';
    outLine.textContent = buses.length === 0 ? 'No buses on this route right now.'
      : `${buses.length} ${buses.length === 1 ? 'bus' : 'buses'} on this route right now${fromTimetable}.`;
    // Rebuilt each time, so keep keyboard focus on the same bus.
    const focused = list.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.bus : undefined;
    list.hidden = buses.length === 0;
    list.replaceChildren(...buses.map(({ object, info, next }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stop-link';
      b.dataset.bus = String(object.id);
      const name = info?.label ? `Bus ${info.label}` : '';
      const where = next ? `next stop ${this.buses.data.stops[next.stopIndex].name}` : 'finishing its run';
      b.append(...iconNodes('🚌'), ' ', name ? `${name} · ${where}` : where[0].toUpperCase() + where.slice(1));
      b.addEventListener('click', () => this.goToBus(object));
      if (next) return arrivalRow(next.arrival, b);
      const li = document.createElement('li');
      li.append(b);
      return li;
    }));
    if (focused) list.querySelector<HTMLElement>(`[data-bus="${focused}"]`)?.focus();
  }

  /**
   * Shows the card. Keyboard and screen-reader users are taken to its heading,
   * so it's read out, and brought back where they were when it closes.
   */
  private revealCard(): void {
    const wasHidden = this.card.hidden;
    this.card.hidden = false;
    if (!usingKeyboard) return;
    if (wasHidden && document.activeElement instanceof HTMLElement && !this.card.contains(document.activeElement)) {
      this.returnFocus = document.activeElement;
    }
    const title = this.cardBody.querySelector<HTMLElement>('h2');
    if (title && !this.card.contains(document.activeElement)) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  /**
   * Every bus stop and its next buses, as a plain list: the map's arrivals for
   * anyone using a screen reader or a keyboard, or who just prefers a list.
   */
  openArrivalsList(): void {
    this.resetCard();
    this.onLink?.(null);
    const intro = document.createElement('p');
    intro.className = 'note';
    setIconText(intro, this.myStops.saved.length
      ? 'Every stop with its next buses, your saved ★ stops first. Choose a stop for more times and live updates.'
      : 'Every stop with its next buses. Choose a stop for more times and live updates.');
    const label = document.createElement('label');
    label.className = 'list-filter';
    label.textContent = 'Find a stop';
    const filter = document.createElement('input');
    filter.type = 'search';
    filter.autocomplete = 'off';
    label.append(filter);
    const count = document.createElement('p');
    count.className = 'note';
    count.setAttribute('aria-live', 'polite');
    const list = document.createElement('ul');
    list.className = 'stop-list';

    const stops = this.buses.data.stops;
    const isSaved = (i: number) => this.myStops.has(stops[i].id);
    const order = savedFirst(stops.map((_, i) => i).sort((a, b) => stops[a].name.localeCompare(stops[b].name)), isSaved);
    const { rows, fillTimes } = this.stopRows(order, list);
    for (const row of rows) {
      if (isSaved(row.index)) markSaved(row.li.querySelector('button')!, row.name);
    }
    const applyFilter = () => {
      const words = filter.value.trim().toLowerCase();
      let shown = 0;
      for (const row of rows) {
        row.li.hidden = !!words && !row.name.toLowerCase().includes(words);
        if (!row.li.hidden) shown++;
      }
      count.textContent = `${shown} ${shown === 1 ? 'stop' : 'stops'}`;
    };
    filter.addEventListener('input', applyFilter);
    applyFilter();
    this.cardBody.replaceChildren(heading('Bus arrivals'), intro, label, count, list);
    this.revealCard();
    this.keepTimesCurrent(list, fillTimes);
  }

  /** The stops saved on this device, each with its next buses. */
  openMyStops(): void {
    this.resetCard();
    this.onLink?.(null);
    const stops = this.buses.data.stops;
    const indices = this.myStops.saved
      .map((id) => stops.findIndex((s) => s.id === id))
      .filter((index) => index >= 0);
    const note = document.createElement('p');
    note.className = 'note';
    setIconText(note, 'Saved on this device only. Open any bus stop and tap “☆ Save stop” to add it here.');
    if (!indices.length) {
      this.cardBody.replaceChildren(heading('My stops'), note);
      this.revealCard();
      return;
    }
    const list = document.createElement('ul');
    list.className = 'stop-list';
    const { rows, fillTimes } = this.stopRows(indices, list);
    for (const row of rows) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'stop-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${row.name} from My stops`);
      remove.addEventListener('click', () => {
        this.myStops.toggle(stops[row.index].id);
        this.openMyStops();
      });
      row.li.append(remove);
    }
    this.cardBody.replaceChildren(heading('My stops'), list, note);
    this.revealCard();
    this.keepTimesCurrent(list, fillTimes);
  }

  /** A list row for each stop: its name (a button that opens the stop) and its next three buses. */
  private stopRows(indices: number[], list: HTMLElement) {
    const stops = this.buses.data.stops;
    const rows: { index: number; name: string; li: HTMLElement; next: HTMLElement }[] = [];
    for (const index of indices) {
      const stop = stops[index];
      const name = this.stopLabel(index);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.addEventListener('click', () => {
        this.onFlyTo?.(stop.x, stop.z);
        this.open({ kind: 'stop', index });
      });
      const next = document.createElement('span');
      next.className = 'stop-next';
      li.append(b, next);
      list.append(li);
      rows.push({ index, name, li, next });
    }
    const fillTimes = () => {
      for (const row of rows) {
        const arrivals = this.buses.predictions.upcomingAt(row.index, 3).filter((a) => !a.notStopping);
        row.next.textContent = arrivals.length
          ? arrivals.map((a) => `${this.buses.routeOfTrip(a.tripIndex)?.name ?? 'Bus'} ${arrivalWords(a)}`).join(', ')
          : this.noBusesLine(row.index);
      }
    };
    fillTimes();
    return { rows, fillTimes };
  }

  /** A stop's name, plus its routes when another stop shares the name (one on each side of the street). */
  private stopLabel(index: number): string {
    const stops = this.buses.data.stops;
    const name = stops[index].name;
    const twin = stops.some((s, i) => i !== index && s.name === name);
    const routes = this.buses.routesAtStop(index).map((r) => r.name).join(', ');
    return twin && routes ? `${name} (${routes})` : name;
  }

  /** "No more buses today. First bus tomorrow at 7:05 am." Remembered for the day: the lists ask every 30 seconds. */
  private noBusesLine(stopIndex: number): string {
    const today = pullmanNow().ymd;
    if (this.noBusesDay !== today) {
      this.noBusesDay = today;
      this.noBusesCache.clear();
    }
    let line = this.noBusesCache.get(stopIndex);
    if (line === undefined) {
      const { ranToday, next } = this.buses.schedule.laterService(stopIndex);
      line = noBusesWords(ranToday, next);
      this.noBusesCache.set(stopIndex, line);
    }
    return line;
  }
  private noBusesDay = '';
  private readonly noBusesCache = new Map<number, string>();

  /** Refreshes live times now and every 30 seconds while the list is on screen. */
  private keepTimesCurrent(list: HTMLElement, fillTimes: () => void): void {
    clearInterval(this.refreshTimer);
    void this.buses.predictions.refresh().then(() => { if (list.isConnected) fillTimes(); });
    this.refreshTimer = window.setInterval(() => {
      if (!list.isConnected) return;
      void this.buses.predictions.refresh().then(fillTimes);
    }, 30_000);
  }

  /** The keys that work on the map. */
  openKeyboardHelp(keys: [string, string][]): void {
    this.resetCard();
    this.onLink?.(null);
    const dl = document.createElement('dl');
    dl.className = 'key-list';
    for (const [key, what] of keys) {
      const dt = document.createElement('dt');
      dt.textContent = key;
      const dd = document.createElement('dd');
      dd.textContent = what;
      dl.append(dt, dd);
    }
    const tip = document.createElement('p');
    tip.className = 'note';
    tip.textContent = 'Tab moves between buttons. Bus routes and stops can all be reached from the route buttons at the bottom, or from the list of bus arrivals.';
    this.cardBody.replaceChildren(heading('Keyboard'), dl, tip);
    this.revealCard();
  }

  /** Shows a custom panel, such as the trip planner, in the card. */
  showPanel(root: HTMLElement, onClose: () => void): void {
    this.resetCard();
    this.onLink?.(null);
    this.panelClosed = onClose;
    this.cardBody.replaceChildren(root);
    this.revealCard();
  }

  private leavePanel(): void {
    const closed = this.panelClosed;
    this.panelClosed = null;
    closed?.();
  }

  /** Stops timers and forgets what the card was showing, before it shows something else. */
  private resetCard(): void {
    this.leavePanel();
    this.buses.tagArrivals([]);
    clearInterval(this.refreshTimer);
    this.openStop = -1;
    this.openBus = null;
    this.openRouteId = null;
    this.showingAlerts = false;
    this.places.highlight(-1);
    this.highlight.visible = false;
  }

  openAlerts(): void {
    this.leavePanel();
    this.buses.tagArrivals([]);
    clearInterval(this.refreshTimer);
    this.openRouteId = null;
    this.openStop = -1;
    this.openBus = null;
    this.showingAlerts = true;
    this.places.highlight(-1);
    this.highlight.visible = false;
    this.showAlerts();
    this.revealCard();
  }

  private showAlerts(): void {
    const alerts = this.buses.alerts.active();
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = alerts.length
      ? `From Pullman Transit. Stops named in an alert are shown in amber on the map.`
      : 'No service alerts right now.';
    this.cardBody.replaceChildren(
      heading('Service alerts'),
      ...alerts.map((a) => alertBlock(a, null, true)),
      note,
    );
  }

  open(what: Picked): void {
    // A shared link to a shop's building opens the shop, as tapping it does.
    const picked: Picked = what.kind === 'building' ? this.tapped.opens(what.index, ...centreOf(this.map.buildings[what.index].p)) ?? what : what;
    this.leavePanel();
    this.buses.tagArrivals([]);
    clearInterval(this.refreshTimer);
    this.showingAlerts = false;
    this.openRouteId = null;
    this.openStop = picked.kind === 'stop' ? picked.index : -1;
    this.openBus = picked.kind === 'bus' ? picked.object : null;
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
    } else {
      const bus = picked.object;
      this.showBus(bus);
      // Keep the next stops current while the card is open; stop when the bus finishes its run.
      const refresh = () => void this.buses.predictions.refresh().then(() => {
        if (this.card.hidden || this.openBus !== bus) return;
        if (this.buses.isOnMap(bus)) this.showBus(bus);
      });
      refresh();
      this.refreshTimer = window.setInterval(refresh, 15_000);
    }
    this.revealCard();
    if (picked.kind !== 'bus') this.linkTo(picked);
    else {
      const trip = this.buses.busFor(picked.object)?.tripIndex;
      this.linkTo(trip === undefined ? null : { kind: 'bus', trip });
    }
  }

  private linkTo(shared: Shared | null): void {
    this.onLink?.(shared && this.links ? this.links.hashFor(shared) : null);
  }

  /** "Share": the phone's share sheet where there is one, otherwise copies the link. */
  private shareButton(title: string): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'button secondary share';
    b.textContent = 'Share';
    b.addEventListener('click', async () => {
      const url = location.href;
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ title: `${title} · Pullman Live`, url }); } catch { /* closed the share sheet */ }
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        b.textContent = 'Link copied';
      } catch {
        b.textContent = 'Copy the address bar to share';
      }
      setTimeout(() => { b.textContent = 'Share'; }, 2500);
    });
    return b;
  }

  close(): void {
    const hadFocus = this.card.contains(document.activeElement);
    if (hadFocus && this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
    this.onLink?.(null);
    this.leavePanel();
    clearInterval(this.refreshTimer);
    this.openStop = -1;
    this.openBus = null;
    this.openRouteId = null;
    this.showingAlerts = false;
    this.buses.tagArrivals([]);
    this.card.hidden = true;
    this.places.highlight(-1);
    this.highlight.visible = false;
  }

  /** Call when following starts or stops, so an open bus card's button says the right thing. */
  followChanged(): void {
    if (this.openBus && !this.card.hidden && this.buses.isOnMap(this.openBus)) {
      const hadFocus = this.card.contains(document.activeElement);
      this.showBus(this.openBus);
      // Keep keyboard users on the button they just pressed.
      if (hadFocus) this.cardBody.querySelector<HTMLElement>('.button')?.focus();
    }
  }

  /** A shop's opening status or a stop's next bus, in a few words, for search results and the hover label. */
  statusOf(kind: 'place' | 'stop', index: number): ResultStatus | null {
    if (kind === 'place') {
      const now = pullmanNow();
      const line = openingLine(this.map.places[index].h, now.weekday, Math.floor(now.seconds / 60));
      return line ? { text: line.text, tone: line.soon ? 'soon' : line.open ? 'open' : 'closed' } : null;
    }
    const next = this.buses.predictions.upcomingAt(index, 3).find((a) => !a.notStopping);
    if (!next) return null;
    return { text: `Next bus: ${this.buses.routeOfTrip(next.tripIndex)?.name ?? 'Bus'} ${arrivalWords(next)}`, tone: 'bus' };
  }

  private labelFor(picked: Picked): string | null {
    if (picked.kind === 'place') return this.map.places[picked.index].n;
    if (picked.kind === 'building') return this.map.buildings[picked.index].n ?? null;
    if (picked.kind === 'stop') return `Bus stop: ${this.buses.data.stops[picked.index].name}`;
    const info = this.buses.busFor(picked.object);
    if (!info) return null;
    const running = this.runningOf(picked.object);
    return `${info.route?.name ?? 'Bus'}${info.live ? ` (live${running ? `, ${running.toLowerCase()}` : ''})` : ''}`;
  }

  private directionsButton(label: string, x: number, z: number, secondary = false): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = secondary ? 'button secondary' : 'button';
    b.textContent = 'Directions';
    b.addEventListener('click', () => this.onDirections?.({ label, x, z }));
    return b;
  }

  private showPlace(index: number): void {
    const place = this.map.places[index];
    const category = placeCategory(place.k);
    this.places.highlight(index);
    this.cardBody.replaceChildren(
      heading(place.n),
      kindLine(`${prettyKind(place.k)} · ${category.label}`, category.colour),
      ...(place.about ? [aboutLine(place.about)] : []),
      ...openingNow(place.h),
      ...this.walkFromYouTo(place.x, place.z),
      details([['Hours', place.h ? friendlyHours(place.h) : undefined], ['Address', place.a], ['Phone', place.t]]),
      ...this.nearbyStopsSection(place.x, place.z),
      this.directionsButton(place.n, place.x, place.z),
      linkButton('See it on Google Maps', googleMapsLink(place.n, place.a)),
      ...(place.w ? [linkButton(place.about ? 'Read more' : 'Website', place.w, true)] : []),
      this.shareButton(place.n),
    );
  }

  private showBuilding(index: number): void {
    const building = this.map.buildings[index];
    const range = this.buildings.ranges[index];
    const source = this.buildings.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const slice = (source.array as Float32Array).slice(range.start * 9, (range.start + range.count) * 9);
    this.highlight.light(slice);
    this.cardBody.replaceChildren(
      heading(building.n ?? 'Building'),
      kindLine(BUILDING_KINDS[building.k] ?? 'Building', null),
      ...this.walkFromYouTo(...centreOf(building.p)),
      ...this.shopsInside(index),
      ...(building.n ? this.nearbyStopsSection(...centreOf(building.p)) : []),
      ...(building.n ? [this.directionsButton(building.n, ...centreOf(building.p))] : []),
      linkButton('See it on Google Maps', googleMapsLink(building.n ?? '')),
      ...(building.n ? [this.shareButton(building.n)] : []),
    );
  }

  /** The shops inside a building, each a button that opens its card, with whether it's open now. */
  private shopsInside(index: number): HTMLElement[] {
    const shops = this.tapped.inside(index);
    if (!shops.length) return [];
    const title = document.createElement('h3'), list = document.createElement('ul');
    title.className = 'close-stops-title';
    title.textContent = 'Inside';
    list.className = 'close-stops';
    for (const shop of shops) {
      const li = document.createElement('li'), b = document.createElement('button');
      const name = document.createElement('strong'), kind = document.createElement('small'), now = document.createElement('span');
      b.type = 'button';
      name.textContent = this.map.places[shop].n;
      kind.textContent = prettyKind(this.map.places[shop].k);
      now.className = 'close-next';
      now.textContent = this.statusOf('place', shop)?.text ?? '';
      b.append(name, kind, now);
      b.addEventListener('click', () => this.open({ kind: 'place', index: shop }));
      li.append(b);
      list.append(li);
    }
    return [title, list];
  }

  private showStop(index: number): void {
    const stop = this.buses.data.stops[index];
    const routes = this.buses.routesAtStop(index);
    const arrivals = this.buses.predictions.upcomingAt(index, 6);
    const list = document.createElement('ul');
    list.className = 'arrivals';
    // Tag the buses on their way here on the map, so you can see which one is yours.
    this.buses.tagArrivals(arrivals
      .filter((a) => !a.notStopping && a.secondsAway < TAG_WITHIN)
      .map((a) => ({ tripIndex: a.tripIndex, text: shortWhen(a) })));
    const lastBuses = this.buses.schedule.lastBusesAt(index);
    // Keyed by trip and time: a loop can pass the same stop twice on one trip.
    const lastTrips = new Set(lastBuses.map((b) => `${b.tripIndex}:${b.seconds}`));
    for (const a of arrivals) {
      const route = this.buses.routeOfTrip(a.tripIndex);
      const label: (Node | string)[] = [chip(route?.color ?? '#999'), route?.name ?? 'Bus'];
      if (lastTrips.has(`${a.tripIndex}:${a.scheduled}`)) label.push(lastBusTag());
      // "3 stops away": where the bus is, for buses already out on the road.
      const away = a.notStopping ? null : this.buses.stopsAway(a.tripIndex, index, a.scheduled);
      if (away !== null && away <= MAX_STOPS_AWAY) label.push(stopsAwayTag(away));
      // A bus already out on the road: tap it to go to it.
      const bus = a.notStopping ? undefined : this.buses.busObjectForTrip(a.tripIndex);
      const row = arrivalRow(a, ...(bus ? [this.busLink(bus, route?.name ?? 'bus', label)] : label));
      const bell = this.alertBell(index, a, route?.name ?? 'bus', stop.name);
      if (bell) row.append(bell);
      list.append(row);
    }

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
      this.stopKindLine(routes),
      this.saveStopButton(index),
      ...this.walkFromYouLine(index),
    ];
    const stopAlerts = this.buses.alerts.forStop(index, routes.map((r) => r.id));
    for (const { alert, reason } of stopAlerts) body.push(alertBlock(alert, reason, false));
    const others = this.buses.alerts.general().filter((a) => !stopAlerts.some((s) => s.alert === a));
    if (others.length) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'alert-link';
      more.textContent = `${others.length} service ${others.length === 1 ? 'alert' : 'alerts'} for all buses`;
      more.addEventListener('click', () => this.openAlerts());
      body.push(more);
    }
    if (arrivals.length) body.push(list, note, ...this.lastBusLine(lastBuses));
    else body.push(this.noMoreBuses(index));
    body.push(...this.closeStopsSection(index));
    body.push(
      this.timetableButton(index),
      this.directionsButton(`${stop.name} (bus stop)`, stop.x, stop.z, true),
      this.shareButton(stop.name),
    );
    this.cardBody.replaceChildren(...body);
  }

  /** A 🔔 button to be told when this bus is 5 minutes away (lit up once it's set). */
  private alertBell(stopIndex: number, a: Arrival, route: string, stopName: string): HTMLButtonElement | null {
    const alerts = this.busAlerts;
    if (!alerts) return null;
    const on = alerts.isWatching(stopIndex, a);
    if (!on && !canAlert(a)) return null;
    const bell = document.createElement('button');
    bell.type = 'button';
    bell.className = on ? 'alert-bell on' : 'alert-bell';
    setIconText(bell, '🔔');
    const minutes = ALERT_LEAD / 60;
    bell.title = on ? `Alert set: tap to cancel` : `Tell me when the ${route} is ${minutes} min away`;
    bell.setAttribute('aria-label', bell.title);
    bell.setAttribute('aria-pressed', String(on));
    bell.addEventListener('click', () => {
      alerts.toggle({ stopIndex, tripIndex: a.tripIndex, scheduled: a.scheduled, route, stopName });
    });
    return bell;
  }

  /**
   * "🚶 4 min walk from you · Leave in 2 min for the Blue, due in 7 min", once
   * Near me has found you. Your location never leaves this device.
   */
  private walkFromYouLine(index: number): HTMLElement[] {
    const stop = this.buses.data.stops[index];
    const walkSeconds = this.walkFromYou?.(stop.x, stop.z) ?? null;
    if (walkSeconds === null) return [];
    const [line] = this.walkLine(walkSeconds);
    const buses = this.buses.predictions.upcomingAt(index, 6).filter((a) => !a.notStopping)
      .map((a) => ({ secondsAway: a.secondsAway, route: this.buses.routeOfTrip(a.tripIndex)?.name ?? 'bus' }));
    const advice = leaveAdvice(buses, walkSeconds, pullmanNow().seconds);
    if (advice) {
      const leave = document.createElement('span');
      leave.className = advice.now ? 'leave now' : 'leave';
      leave.textContent = advice.text;
      line.append(' · ', leave);
    }
    return [line];
  }

  /** "🚶 6 min walk from you" for a shop or building, once Near me has found you. */
  private walkFromYouTo(x: number, z: number): HTMLElement[] {
    const walkSeconds = this.walkFromYou?.(x, z) ?? null;
    return walkSeconds === null ? [] : this.walkLine(walkSeconds);
  }

  private walkLine(walkSeconds: number): [HTMLElement] {
    const line = document.createElement('p');
    line.className = 'walk-from-you';
    line.append(...iconNodes(`🚶 ${walkMinutes(walkSeconds)} min walk from you`));
    return [line];
  }

  /** A link that highlights a route on the map and opens its card, as its button along the bottom does. */
  private routeLink(route: TransitRoute, text: string): HTMLElement {
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'route-link';
    link.textContent = text;
    link.title = `Show the ${route.name} route`;
    link.addEventListener('click', () => this.focusRoute(route.id));
    return link;
  }

  /** "Bus stop · Campus Route, Lentil", each route a link that opens its card and highlights it on the map. */
  private stopKindLine(routes: TransitRoute[]): HTMLElement {
    // One inline run of text, so it wraps like a sentence inside the flex line.
    const text = document.createElement('span');
    text.append('Bus stop');
    routes.forEach((route, i) => text.append(i === 0 ? ' · ' : ', ', this.routeLink(route, route.name)));
    const line = kindLine('', '#2f6fd6');
    line.append(text);
    return line;
  }

  /**
   * "Stops close by": the stop across the street (buses going the other way)
   * and any others a minute's walk away, each with its next buses.
   */
  private closeStopsSection(index: number): HTMLElement[] {
    return this.stopListSection('Stops close by', closeStops(this.buses.data.stops, index)).section;
  }

  /**
   * "Bus stops nearby" on a shop or building card: the stops within a short
   * walk, with the next buses at each, kept current while the card is open.
   */
  private nearbyStopsSection(x: number, z: number): HTMLElement[] {
    const { section, fill } = this.stopListSection('Bus stops nearby', stopsNear(this.buses.data.stops, x, z));
    if (section.length) this.keepTimesCurrent(section[1], fill);
    return section;
  }

  /** Flies to a bus and opens its card. */
  private goToBus(object: THREE.Object3D): void {
    const at = object.getWorldPosition(new THREE.Vector3());
    this.onFlyTo?.(at.x, at.z, 200);
    this.open({ kind: 'bus', object });
  }

  /** An arrival's route name and tags as a button that goes to its bus, with a › to show it can be tapped. */
  private busLink(object: THREE.Object3D, routeName: string, label: (Node | string)[]): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bus-link';
    b.title = `Show this ${routeName} bus on the map`;
    const caret = document.createElement('span');
    caret.className = 'bus-link-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = '›';
    b.append(...label, caret);
    b.addEventListener('click', () => this.goToBus(object));
    return b;
  }

  /** A titled list of stops: each with its walk and next buses, and a tap opens it. */
  private stopListSection(titleText: string, close: { index: number; metres: number }[]): { section: HTMLElement[]; fill: () => void } {
    const stops = this.buses.data.stops;
    if (!close.length) return { section: [], fill: () => {} };
    const title = document.createElement('h3');
    title.className = 'close-stops-title';
    title.textContent = titleText;
    const list = document.createElement('ul');
    list.className = 'close-stops';
    const rows: { other: number; next: HTMLElement }[] = [];
    for (const { index: other, metres } of close) {
      const stop = stops[other];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      const name = document.createElement('strong');
      name.textContent = this.stopLabel(other);
      const walk = document.createElement('small');
      // Straight-line distance, plus a little for crossing the street.
      walk.textContent = `${Math.max(1, Math.round((metres * 1.3) / WALK_SPEED / 60))} min walk`;
      const next = document.createElement('span');
      next.className = 'close-next';
      rows.push({ other, next });
      b.append(name, walk, next);
      b.addEventListener('click', () => {
        this.onFlyTo?.(stop.x, stop.z);
        this.open({ kind: 'stop', index: other });
      });
      li.append(b);
      list.append(li);
    }
    const fill = () => {
      for (const { other, next } of rows) {
        const arrivals = this.buses.predictions.upcomingAt(other, 2).filter((a) => !a.notStopping);
        if (!arrivals.length) {
          next.textContent = this.noBusesLine(other);
          continue;
        }
        next.replaceChildren(...arrivals.map((a) => {
          const route = this.buses.routeOfTrip(a.tripIndex);
          const item = document.createElement('span');
          item.append(chip(route?.color ?? '#999'), `${route?.name ?? 'Bus'} ${arrivalWords(a)}`);
          return item;
        }));
      }
    };
    fill();
    return { section: [title, list], fill };
  }

  /** "☆ Save stop" / "★ In My stops": keeps the stop on this device. */
  private saveStopButton(index: number): HTMLElement {
    const id = this.buses.data.stops[index].id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'save-stop';
    const show = () => {
      const saved = this.myStops.has(id);
      setIconText(b, saved ? '★ In My stops' : '☆ Save stop');
      b.setAttribute('aria-pressed', String(saved));
      b.title = saved ? 'Tap to remove it from My stops' : 'Keep this stop in My stops, on this device';
    };
    b.addEventListener('click', () => {
      this.myStops.toggle(id);
      show();
    });
    show();
    return b;
  }

  /** "Last buses today: Blue at 8:40 pm, Paradise at 6:15 pm." Only routes still running. */
  private lastBusLine(lastBuses: { routeId: string; seconds: number }[]): HTMLElement[] {
    const now = pullmanNow().seconds;
    const still = lastBuses.filter((b) => b.seconds >= now - 60);
    if (!still.length) return [];
    const p = document.createElement('p');
    p.className = 'note last-buses';
    const name = (id: string) => this.buses.routes.find((r) => r.id === id)?.name ?? 'Bus';
    p.textContent = still.length === 1
      ? `Last ${name(still[0].routeId)} bus here today: ${clockTime(still[0].seconds)}.`
      : `Last buses here today: ${still.map((b) => `${name(b.routeId)} at ${clockTime(b.seconds)}`).join(', ')}.`;
    return [p];
  }

  /** "No more buses today. First bus: tomorrow at 7:05 am (Campus Route)." */
  private noMoreBuses(stopIndex: number): HTMLElement {
    const p = document.createElement('p');
    p.className = 'note';
    const { ranToday, next } = this.buses.schedule.laterService(stopIndex);
    if (!next) {
      p.textContent = 'No buses are scheduled at this stop this week.';
      return p;
    }
    const day = next.daysAhead === 1 ? 'tomorrow' : WEEKDAYS[next.weekday];
    const route = this.buses.routeOfTrip(next.tripIndex)?.name;
    p.textContent = `${ranToday ? 'No more buses here today.' : 'No buses here today.'} First bus ${day} at ${clockTime(next.seconds)}${route ? ` (${route})` : ''}.`;
    return p;
  }

  private timetableButton(index: number): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'button secondary';
    b.textContent = 'Today’s timetable';
    b.addEventListener('click', () => this.openTimetable(index));
    return b;
  }

  /**
   * Every bus due at a stop today (or tomorrow), grouped by route: for
   * planning ahead, past the next few buses the stop card shows.
   */
  openTimetable(index: number, tomorrow = false): void {
    this.resetCard();
    const stop = this.buses.data.stops[index];
    const day = pullmanNow(new Date(Date.now() + (tomorrow ? 86_400_000 : 0)));

    const days = document.createElement('div');
    days.className = 'day-switch';
    days.setAttribute('role', 'group');
    days.setAttribute('aria-label', 'Day');
    for (const [label, isTomorrow] of [['Today', false], ['Tomorrow', true]] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(isTomorrow === tomorrow));
      b.addEventListener('click', () => { if (isTomorrow !== tomorrow) this.openTimetable(index, isTomorrow); });
      days.append(b);
    }

    const groups = this.buses.schedule.dayTimetable(index, day);
    const cells: { seconds: number; li: HTMLElement }[][] = [];
    const sections: HTMLElement[] = groups.map(({ routeId, times }) => {
      const route = this.buses.data.routes.find((r) => r.id === routeId);
      const section = document.createElement('section');
      section.className = 'timetable-route';
      const title = document.createElement('h3');
      title.append(chip(route?.color ?? '#999'), route?.name ?? 'Bus');
      const list = document.createElement('ul');
      list.className = 'timetable-times';
      const row = times.map((seconds) => {
        const li = document.createElement('li');
        li.textContent = clockTime(seconds);
        list.append(li);
        return { seconds, li };
      });
      cells.push(row);
      section.append(title, list);
      return section;
    });
    // Today, fade the times already gone and pick out each route's next bus.
    const mark = () => {
      if (tomorrow) return;
      const seconds = pullmanNow().seconds - 30;
      for (const row of cells) {
        const next = row.find((c) => c.seconds >= seconds);
        for (const c of row) {
          c.li.className = c === next ? 'next' : c.seconds < seconds ? 'gone' : '';
          if (c === next) c.li.setAttribute('aria-label', `${clockTime(c.seconds)}, next bus`);
          else c.li.removeAttribute('aria-label');
        }
      }
    };
    mark();

    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = groups.length
      ? `Timetable times from Pullman Transit. Buses can run a few minutes early or late: the stop card shows live times.`
      : `No buses stop here ${tomorrow ? 'tomorrow' : 'today'}.`;

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'button secondary';
    back.textContent = '‹ Back to the stop';
    back.addEventListener('click', () => this.open({ kind: 'stop', index }));

    this.cardBody.replaceChildren(
      heading(stop.name),
      kindLine(`Timetable · ${tomorrow ? 'tomorrow' : 'today'}, ${WEEKDAYS[day.weekday]}`, '#2f6fd6'),
      days,
      ...sections,
      note,
      back,
    );
    this.revealCard();
    this.linkTo({ kind: 'stop', index });
    // Keep "next" and the faded times right while it stays open.
    if (!tomorrow) this.refreshTimer = window.setInterval(mark, 30_000);
  }

  private showBus(object: THREE.Object3D): void {
    const info = this.buses.busFor(object);
    if (!info) return;
    const rows: [string, string | undefined][] = [
      // Every Pullman trip is signed "Loop", which says nothing, so it's left out.
      ['Heading to', info.headsign && info.headsign !== info.route?.name && info.headsign !== 'Loop' ? info.headsign : undefined],
      ['Running', this.runningOf(object)],
      ['Bus', info.label],
      ['Speed', info.speed !== undefined ? `${Math.round(info.speed * 2.237)} mph` : undefined],
      ['Position', info.live ? `Live, ${secondsAgo(info.updated)}` : 'Estimated from the timetable'],
    ];
    // "Follow this bus", or "Stop following" while the map is already following it.
    const following = this.isFollowing?.(object) ?? false;
    const follow = document.createElement('button');
    follow.type = 'button';
    follow.className = following ? 'button secondary' : 'button';
    follow.textContent = following ? 'Stop following' : 'Follow this bus';
    follow.addEventListener('click', () => (following ? this.onUnfollow?.() : this.onFollow?.(object)));
    this.cardBody.replaceChildren(
      heading(info.route?.name ?? 'Bus'),
      this.busKindLine(info.route),
      details(rows),
      ...this.nextStopsOf(object, info.tripIndex),
      follow,
      // A link that opens the map following this bus, for as long as this ride lasts.
      ...(info.tripIndex !== undefined ? [this.shareButton(`${info.route?.name ?? 'Bus'} bus`)] : []),
    );
  }

  /** "Pullman Transit · See the whole route", the link opening the route's card. */
  private busKindLine(route: TransitRoute | undefined): HTMLElement {
    const line = kindLine('', route?.color ?? '#999');
    const text = document.createElement('span');
    text.append('Pullman Transit');
    if (route) text.append(' · ', this.routeLink(route, 'See the whole route'));
    line.append(text);
    return line;
  }

  /**
   * "On time" or "4 min late", from Pullman Transit's live prediction for the
   * bus's next stop. Undefined when there isn't one.
   */
  runningOf(object: THREE.Object3D): string | undefined {
    const next = this.buses.nextStops(object, 1)[0]?.arrival;
    return next?.live && !next.notStopping && next.delay !== undefined ? punctuality(next.delay) : undefined;
  }

  /** "Next stops": where the bus stops next and when, each a button that opens the stop. */
  private nextStopsOf(object: THREE.Object3D, tripIndex: number | undefined): HTMLElement[] {
    if (tripIndex === undefined) return [];
    const ahead = this.buses.nextStops(object, NEXT_STOPS);
    const sub = document.createElement('h3');
    sub.textContent = 'Next stops';
    if (!ahead.length) {
      const p = document.createElement('p');
      p.className = 'note';
      p.textContent = 'This bus is finishing its run.';
      return [sub, p];
    }
    const list = document.createElement('ul');
    list.className = 'arrivals next-stops';
    for (const { stopIndex, arrival } of ahead) {
      const stop = this.buses.data.stops[stopIndex];
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'stop-link';
      name.textContent = stop.name;
      name.addEventListener('click', () => {
        this.onFlyTo?.(stop.x, stop.z);
        this.open({ kind: 'stop', index: stopIndex });
      });
      list.append(arrivalRow(arrival, name));
    }
    return [sub, list];
  }
}

/** "Open now · closes 9 pm", in green or grey, using Pullman time. */
function openingNow(hours: string | undefined): HTMLElement[] {
  const now = pullmanNow();
  const line = openingLine(hours, now.weekday, Math.floor(now.seconds / 60));
  if (!line) return [];
  const p = document.createElement('p');
  p.className = `open-now ${line.soon ? 'is-soon' : line.open ? 'is-open' : 'is-closed'}`;
  p.textContent = line.text;
  return [p];
}

/** Whether the last thing the person did was press a key (rather than tap or click). */
let usingKeyboard = false;
addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key.length === 1) usingKeyboard = true; }, true);
addEventListener('pointerdown', () => { usingKeyboard = false; }, true);

/** "3 min", "now" or "at 4:15 pm" */
function lastBusTag(): HTMLElement {
  const tag = document.createElement('span');
  tag.className = 'last-bus';
  tag.textContent = 'Last bus';
  tag.title = 'The last bus on this route at this stop today';
  return tag;
}

/** "Now", "4 min" or "6:20 pm": the short form for tags on the map. */
function shortWhen(a: Arrival): string {
  const minutes = Math.round(a.secondsAway / 60);
  if (minutes <= 0) return 'Now';
  return minutes < 60 ? `${minutes} min` : clockTime(pullmanNow().seconds + a.secondsAway);
}

export function arrivalWords(a: Arrival): string {
  const minutes = Math.round(a.secondsAway / 60);
  if (minutes <= 0) return 'now';
  return minutes < 60 ? `in ${minutes} min` : `at ${clockTime(pullmanNow().seconds + a.secondsAway)}`;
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

/** Puts a gold ★ in front of a saved stop's name, and says so to screen readers. */
function markSaved(button: HTMLElement, name: string): void {
  const star = document.createElement('span');
  star.className = 'saved-star';
  setIconText(star, '★');
  star.title = 'In My stops';
  button.prepend(star);
  button.setAttribute('aria-label', `${name}, in My stops`);
}

function kindLine(text: string, colour: string | null): HTMLElement {
  const p = document.createElement('p');
  p.className = 'kind';
  if (colour) p.append(chip(colour));
  p.append(text);
  return p;
}

function aboutLine(text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'about';
  p.textContent = text;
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
/** One arrival: what's arriving (a route, or a stop's name) then when, and whether the time is live. */
/** Further than this, "12 stops away" says less than the time does. */
const MAX_STOPS_AWAY = 8;

function stopsAwayTag(away: number): HTMLElement {
  const span = document.createElement('span');
  span.className = 'stops-away';
  span.textContent = away === 0 ? 'next stop' : `${away} ${away === 1 ? 'stop' : 'stops'} away`;
  return span;
}

function arrivalRow(a: Arrival, ...what: (Node | string)[]): HTMLElement {
  const li = document.createElement('li');
  li.append(...what);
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
  if (a.live && !a.notStopping && a.delay !== undefined && Math.abs(a.delay) >= ON_TIME_WITHIN) {
    tag.textContent = punctuality(a.delay);
  } else {
    tag.textContent = a.live ? 'live' : 'timetable';
  }
  li.append(when, tag);
  return li;
}

/** The middle of a building's footprint. */
function centreOf(p: number[]): [number, number] {
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return [x / (p.length / 2), z / (p.length / 2)];
}


const REASONS: Record<StopAlertReason, string> = {
  stop: 'About this stop',
  route: 'About a route that stops here',
  mentioned: 'Mentions this stop',
};

/**
 * One service alert, in an amber box. On a stop card it starts folded to its
 * headline; on the alerts card it's open.
 */
function alertBlock(alert: ServiceAlert, reason: StopAlertReason | null, open: boolean): HTMLElement {
  const box = document.createElement('details');
  box.className = 'alert';
  box.open = open;
  const summary = document.createElement('summary');
  summary.textContent = alert.header || 'Service alert';
  const meta = document.createElement('p');
  meta.className = 'alert-meta';
  meta.textContent = [reason ? REASONS[reason] : undefined, effectLabel(alert), periodText(alert)].filter(Boolean).join(' · ');
  box.append(summary);
  if (meta.textContent) box.append(meta);
  if (alert.description && alert.description !== alert.header) {
    const p = document.createElement('p');
    p.className = 'alert-text';
    p.textContent = alert.description;
    box.append(p);
  }
  if (alert.url && /^https?:\/\//.test(alert.url)) box.append(linkButton('More from Pullman Transit', alert.url, true));
  return box;
}

const pullmanTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

/** "Until Mon, Dec 7, 11:59 pm", or "From … until …" for an alert that hasn't started yet. */
function periodText(alert: ServiceAlert, now = Date.now() / 1000): string | undefined {
  const period = alert.periods.find((p) => (p.end ?? Infinity) >= now);
  if (!period) return undefined;
  const at = (seconds: number) => pullmanTime.format(new Date(seconds * 1000)).replace(' AM', ' am').replace(' PM', ' pm');
  if (period.start !== undefined && period.start > now) {
    return period.end !== undefined ? `From ${at(period.start)} until ${at(period.end)}` : `From ${at(period.start)}`;
  }
  return period.end !== undefined ? `Until ${at(period.end)}` : undefined;
}

function secondsAgo(date?: Date): string {
  if (!date) return 'just now';
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  return s < 5 ? 'just now' : s < 90 ? `${s} seconds ago` : `${Math.round(s / 60)} minutes ago`;
}
