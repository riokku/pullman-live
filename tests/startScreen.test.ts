import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comeIn, patience } from '../src/comeIn';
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
  /** Just enough of the page for the start screen: its classes, the loading message and the three ways in. */
  function page() {
    const classes = new Set<string>();
    const presses: Partial<Record<Mode, () => void>> = {};
    const status = { hidden: false, textContent: '' }, done: Record<string, string> = {};
    const buttons = (['map', 'drive', 'fight'] as const).map((mode) => ({
      dataset: { mode }, focus: () => {}, addEventListener: (_: string, press: () => void) => { presses[mode] = press; },
    }));
    const root = {
      style: { setProperty: (name: string, value: string) => { done[name] = value; } },
      classList: { add: (c: string) => classes.add(c), remove: (...gone: string[]) => gone.forEach((c) => classes.delete(c)), contains: (c: string) => classes.has(c) },
      querySelector: (selector: string) => (selector === '#loading-text' ? status : buttons[0]),
      querySelectorAll: () => buttons,
    };
    const screen = new StartScreen(root as unknown as HTMLElement);
    const chosen: Mode[] = [];
    screen.onChoose = (mode) => chosen.push(mode);
    return { screen, chosen, classes, presses, status, done };
  }

  it('has a button for the map, the driving game and the fight', () => {
    const page = readFileSync('index.html', 'utf8');
    expect([...page.matchAll(/data-mode="(\w+)"/g)].map((m) => m[1])).toEqual(['map', 'drive', 'fight']);
  });

  it('goes to the fight on its press', () => {
    const { screen, chosen, presses } = page();
    screen.ready();
    presses.fight!();
    expect(chosen).toEqual(['fight']);
  });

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
  });

  it('covers the town while the game gets ready, and a second press does nothing', () => {
    const { screen, chosen, classes, status } = page();
    screen.ready();
    screen.choose('drive');
    screen.wait('Starting the car…');
    expect(screen.open).toBe(true);
    expect(classes.has('loaded')).toBe(false);
    expect(status).toEqual({ hidden: false, textContent: 'Starting the car…' });
    screen.choose('map');
    expect(chosen).toEqual(['drive']);
  });

  it('shows how much is done, and carries on from there for a link that goes straight into a game', () => {
    const { screen, classes, done } = page();
    screen.say('Planting trees…', 0.3);
    expect(done['--done']).toBe('0.3');
    screen.ready(false);
    expect(classes.has('loaded')).toBe(false);
    screen.wait('Starting the car…');
    expect(Number(done['--done'])).toBeGreaterThan(0.8);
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

describe('comeIn', () => {
  /** Writes down what the loading screen is told. */
  const page = () => { const told: string[] = []; return { told, wait: (text: string) => { told.push(text); }, hide: () => { told.push('hide'); } }; };
  beforeEach(() => { vi.stubGlobal('requestAnimationFrame', (then: () => void) => setTimeout(then, 0)); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('lifts the loading screen only once everything is there', async () => {
    const screen = page();
    let there: ((_: boolean) => void) | undefined;
    const going = comeIn(screen, 'Starting the car…', () => new Promise((resolve) => { there = resolve; }), () => screen.told.push('uncovered'));
    await vi.waitFor(() => expect(there).toBeDefined(), 10_000);
    expect(screen.told).toEqual(['Starting the car…']);
    there!(true);
    await going;
    expect(screen.told).toEqual(['Starting the car…', 'hide', 'uncovered']);
  });

  it('leaves things alone if there was no going in after all', async () => {
    const screen = page();
    await comeIn(screen, 'Starting the car…', () => Promise.resolve(false));
    expect(screen.told).toEqual(['Starting the car…']);
  });

  it('shows only the last thing asked for', async () => {
    const screen = page();
    let there: ((_: boolean) => void) | undefined;
    const first = comeIn(screen, 'Starting the car…', () => new Promise((resolve) => { there = resolve; }));
    await vi.waitFor(() => expect(there).toBeDefined(), 10_000);
    const second = comeIn(screen, 'Setting up Main Street…', () => Promise.resolve(true));
    there!(true);
    await Promise.all([first, second]);
    expect(screen.told).toEqual(['Starting the car…', 'Setting up Main Street…', 'hide']);
  });
});

describe('patience', () => {
  it('waits for what comes, but not for ever', async () => {
    let came = false;
    await patience(new Promise<void>((resolve) => setTimeout(() => { came = true; resolve(); }, 10)), 1000);
    expect(came).toBe(true);
    await patience(new Promise(() => {}), 10);
  });
});
