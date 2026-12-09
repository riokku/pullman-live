import { describe, expect, it } from 'vitest';
import { ALERT_LEAD, canAlert, checkAlert, closeMessage, goneMessage, passedMessage, type WatchedBus } from '../src/transit/busAlert';
import type { Arrival } from '../src/transit/predictions';

const arriving = (secondsAway: number, notStopping = false): Arrival =>
  ({ tripIndex: 1, scheduled: 36000, secondsAway, live: true, notStopping });
const bus: WatchedBus = { stopIndex: 2, tripIndex: 1, scheduled: 36000, route: 'Blue', stopName: 'Gesa Field' };

describe('bus alerts', () => {
  it('warns 5 minutes ahead', () => {
    expect(ALERT_LEAD).toBe(300);
    expect(checkAlert(arriving(12 * 60))).toBe('wait');
    expect(checkAlert(arriving(5 * 60))).toBe('close');
    expect(checkAlert(arriving(60))).toBe('close');
  });

  it('says so when the bus will not come after all', () => {
    expect(checkAlert(arriving(-120))).toBe('passed');
    expect(passedMessage(bus)).toBe('The Blue has already been to Gesa Field');
    expect(checkAlert(arriving(600, true))).toBe('gone');
    expect(goneMessage(bus)).toBe("The Blue you were waiting for at Gesa Field isn't stopping there now");
  });

  it('only offers an alert for buses still more than 5 minutes away', () => {
    expect(canAlert(arriving(10 * 60))).toBe(true);
    expect(canAlert(arriving(5 * 60 + 10))).toBe(false);
    expect(canAlert(arriving(20 * 60, true))).toBe(false);
  });

  it('words the alert', () => {
    expect(closeMessage(bus, 300)).toBe('The Blue is 5 min from Gesa Field');
    expect(closeMessage(bus, 40)).toBe('The Blue is about to reach Gesa Field');
  });
});
