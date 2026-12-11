import { describe, expect, it } from 'vitest';
import { modeForLink } from '../src/startScreen';

describe('modeForLink', () => {
  it('shows the start screen for a plain visit', () => {
    expect(modeForLink('')).toBeNull();
    expect(modeForLink('#')).toBeNull();
    expect(modeForLink('#something-else')).toBeNull();
  });

  it('opens the driving game straight away for #drive', () => {
    expect(modeForLink('#drive')).toBe('drive');
  });

  it('opens the live map straight away for a shared stop, bus, route, place, building or the tour', () => {
    for (const hash of ['#stop=123', '#bus=trip-9', '#route=3135', '#place=porchlight-pizza', '#building=bryan-hall', '#tour']) {
      expect(modeForLink(hash)).toBe('map');
    }
  });
});
