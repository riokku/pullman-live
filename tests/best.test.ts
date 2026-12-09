import { describe, expect, it } from 'vitest';
import { beats, BestScore, readBest } from '../src/drive/best';

function memory() {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

describe('best drive score', () => {
  it('counts more money as better, then more passengers', () => {
    expect(beats({ earned: 50, delivered: 3 }, null)).toBe(true);
    expect(beats({ earned: 60, delivered: 2 }, { earned: 50, delivered: 5 })).toBe(true);
    expect(beats({ earned: 50, delivered: 4 }, { earned: 50, delivered: 3 })).toBe(true);
    expect(beats({ earned: 50, delivered: 3 }, { earned: 50, delivered: 3 })).toBe(false);
    expect(beats({ earned: 40, delivered: 9 }, { earned: 50, delivered: 3 })).toBe(false);
  });

  it("doesn't count a round that earned nothing", () => {
    expect(beats({ earned: 0, delivered: 0 }, null)).toBe(false);
  });

  it('remembers the best round on this device', () => {
    const storage = memory();
    const first = new BestScore(storage);
    expect(first.best).toBeNull();
    expect(first.record({ earned: 30, delivered: 2 })).toBe(true);
    expect(first.record({ earned: 20, delivered: 2 })).toBe(false);
    expect(new BestScore(storage).best).toEqual({ earned: 30, delivered: 2 });
  });

  it('ignores a saved best that has been mangled', () => {
    expect(readBest('not json')).toBeNull();
    expect(readBest('{"earned":"lots"}')).toBeNull();
    expect(readBest('{"earned":-5,"delivered":1}')).toBeNull();
    expect(readBest('{"earned":12,"delivered":1}')).toEqual({ earned: 12, delivered: 1 });
  });

  it('still works where the browser keeps nothing', () => {
    const best = new BestScore(null);
    expect(best.record({ earned: 10, delivered: 1 })).toBe(true);
    expect(best.best).toEqual({ earned: 10, delivered: 1 });
  });
});
