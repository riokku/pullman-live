import { describe, expect, it } from 'vitest';
import { RouteLinesSetting } from '../src/routeLines';

/** A stand-in for the browser's storage. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
    clear: () => items.clear(),
    key: (i: number) => [...items.keys()][i] ?? null,
    get length() { return items.size; },
  };
}

describe('RouteLinesSetting', () => {
  it('shows the route lines unless they have been switched off', () => {
    expect(new RouteLinesSetting(memoryStorage()).shown).toBe(true);
  });

  it('remembers switching them off, and on again, on this device', () => {
    const storage = memoryStorage();
    new RouteLinesSetting(storage).shown = false;
    expect(new RouteLinesSetting(storage).shown).toBe(false);
    new RouteLinesSetting(storage).shown = true;
    expect(new RouteLinesSetting(storage).shown).toBe(true);
    expect(storage.length).toBe(0);
  });

  it('still works where the browser blocks storage', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    const setting = new RouteLinesSetting(blocked);
    expect(setting.shown).toBe(true);
    expect(() => { setting.shown = false; }).not.toThrow();
    expect(new RouteLinesSetting(null).shown).toBe(true);
  });
});
