import { describe, expect, it } from 'vitest';
import { modeForLink, StartScreen, type Mode } from '../src/startScreen';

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

describe('StartScreen', () => {
  /** Just enough of the page for the start screen: its classes, the loading message and the two ways in. */
  function page() {
    const classes = new Set<string>();
    const presses: Partial<Record<Mode, () => void>> = {};
    const status = { hidden: false };
    const buttons = (['map', 'drive'] as const).map((mode) => ({
      dataset: { mode }, focus: () => {}, addEventListener: (_: string, press: () => void) => { presses[mode] = press; },
    }));
    const root = {
      classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), contains: (c: string) => classes.has(c) },
      querySelector: (selector: string) => (selector === '#loading-text' ? status : buttons[0]),
      querySelectorAll: () => buttons,
    };
    const screen = new StartScreen(root as unknown as HTMLElement);
    const chosen: Mode[] = [];
    screen.onChoose = (mode) => chosen.push(mode);
    return { screen, chosen, classes, presses, status };
  }

  it('ignores a press while the town loads, and does not act on it later', () => {
    const { screen, chosen, presses } = page();
    presses.drive!();
    screen.choose('map');
    screen.ready();
    expect(chosen).toEqual([]);
    expect(screen.open).toBe(true);
  });

  it('shows the ways in once the town is ready, and goes in on a press', () => {
    const { screen, chosen, classes, presses, status } = page();
    expect(classes.has('loaded')).toBe(false);
    screen.ready();
    expect(classes.has('loaded')).toBe(true);
    expect(status.hidden).toBe(true);
    presses.drive!();
    expect(chosen).toEqual(['drive']);
    expect(screen.open).toBe(false);
  });

  it('comes back with both ways in still ready', () => {
    const { screen, chosen, classes } = page();
    screen.ready();
    screen.choose('drive');
    screen.show();
    expect(classes.has('loaded')).toBe(true);
    screen.choose('map');
    expect(chosen).toEqual(['drive', 'map']);
  });
});
