import { setIconText } from './icons';
import type { BusLayer } from './transit/buses';
import type { Arrival } from './transit/predictions';
import { checkAlert, closeMessage, goneMessage, passedMessage, type WatchedBus } from './transit/busAlert';

/**
 * "Tell me when it's close": watches one bus on its way to a stop and, 5
 * minutes before it arrives, says so in a banner and (if allowed) a phone or
 * desktop notification. It all happens in this browser, so the map needs to
 * stay open, though it can be in the background.
 */
export class BusAlertWatcher {
  watched: WatchedBus | null = null;
  /** Called when an alert is set, goes off or is cancelled, so open cards can redraw. */
  onChange?: () => void;
  private readonly banner: HTMLElement;
  private readonly text: HTMLElement;
  private checkTimer = 0;
  private refreshTimer = 0;

  constructor(private readonly buses: BusLayer) {
    this.banner = document.createElement('div');
    this.banner.className = 'bus-alert';
    this.banner.setAttribute('role', 'status');
    this.banner.hidden = true;
    this.text = document.createElement('span');
    this.text.className = 'bus-alert-text';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'bus-alert-close';
    close.setAttribute('aria-label', 'Dismiss');
    close.textContent = '✕';
    close.addEventListener('click', () => this.cancel());
    this.banner.append(this.text, close);
    document.body.append(this.banner);
  }

  isWatching(stopIndex: number, a: Arrival): boolean {
    const w = this.watched;
    return !!w && w.stopIndex === stopIndex && w.tripIndex === a.tripIndex && w.scheduled === a.scheduled;
  }

  /** Sets an alert for this bus (replacing any other), or cancels it if it's the one already set. */
  toggle(bus: WatchedBus): void {
    if (this.watched && this.watched.tripIndex === bus.tripIndex && this.watched.stopIndex === bus.stopIndex && this.watched.scheduled === bus.scheduled) {
      this.cancel();
      return;
    }
    // Ask now, while it's a tap that asked for it; the alert still works in the page if they say no.
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission().catch(() => undefined);
    this.stopTimers();
    this.watched = bus;
    this.check();
    this.checkTimer = window.setInterval(() => this.check(), 15_000);
    this.refreshTimer = window.setInterval(() => void this.buses.predictions.refresh().then(() => this.check()), 30_000);
    this.onChange?.();
  }

  cancel(): void {
    this.stopTimers();
    this.watched = null;
    this.banner.hidden = true;
    this.banner.classList.remove('is-ringing');
    this.onChange?.();
  }

  private check(): void {
    const bus = this.watched;
    if (!bus) return;
    const arrival = this.arrivalOf(bus);
    const state = arrival ? checkAlert(arrival) : 'gone';
    if (state === 'wait') {
      const minutes = Math.round(arrival!.secondsAway / 60);
      this.show(`🔔 ${bus.route} to ${bus.stopName} · due in ${minutes} min · I'll tell you at 5 min`, false);
      return;
    }
    const message = state === 'close' ? closeMessage(bus, arrival!.secondsAway)
      : state === 'passed' ? passedMessage(bus) : goneMessage(bus);
    // The alert has gone off: stop watching, and leave the banner up until it's dismissed.
    this.stopTimers();
    this.watched = null;
    this.show(`🔔 ${message}`, true);
    this.notify(message);
    navigator.vibrate?.([200, 100, 200]);
    this.onChange?.();
  }

  /** This bus's visit to the stop, live if Pullman Transit has a prediction for it. */
  private arrivalOf(bus: WatchedBus): Arrival | null {
    const times = this.buses.data.trips[bus.tripIndex]?.times;
    const timeIndex = times?.findIndex(([stop, seconds]) => stop === bus.stopIndex && seconds === bus.scheduled) ?? -1;
    return timeIndex >= 0 ? this.buses.predictions.forTripStop(bus.tripIndex, timeIndex) : null;
  }

  private show(text: string, ringing: boolean): void {
    setIconText(this.text, text);
    this.banner.classList.toggle('is-ringing', ringing);
    this.banner.hidden = false;
  }

  /** A system notification, if they allowed it (phones need it to come from the service worker). */
  private notify(message: string): void {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const options: NotificationOptions = { body: 'Pullman Live', tag: 'bus-alert', icon: '/icons/icon-192.png' };
    const fallback = () => { try { new Notification(message, options); } catch { /* the banner still shows */ } };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration()
        .then((reg) => (reg ? reg.showNotification(message, options) : fallback()))
        .catch(fallback);
    } else fallback();
  }

  private stopTimers(): void {
    clearInterval(this.checkTimer);
    clearInterval(this.refreshTimer);
  }
}
