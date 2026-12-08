import { describe, expect, it } from 'vitest';
import { MOST_SAVED, MyStops, readSaved, toggleSaved, savedFirst } from '../src/myStops';

function memory(initial: string | null = null) {
  const store = new Map<string, string>();
  if (initial !== null) store.set('pullman-live:my-stops', initial);
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

describe('readSaved', () => {
  it('reads a saved list of stop ids', () => {
    expect(readSaved('["101","205"]')).toEqual(['101', '205']);
  });

  it('ignores missing, broken or odd data', () => {
    expect(readSaved(null)).toEqual([]);
    expect(readSaved('not json')).toEqual([]);
    expect(readSaved('{"a":1}')).toEqual([]);
    expect(readSaved('["101", 7, null, "", "101"]')).toEqual(['101']);
  });
});

describe('toggleSaved', () => {
  it('adds a stop to the end, and takes it out again', () => {
    const one = toggleSaved(['1'], '2');
    expect(one).toEqual(['1', '2']);
    expect(toggleSaved(one, '1')).toEqual(['2']);
  });

  it('keeps only the most recent stops once the list is full', () => {
    let ids: string[] = [];
    for (let i = 0; i <= MOST_SAVED; i++) ids = toggleSaved(ids, String(i));
    expect(ids).toHaveLength(MOST_SAVED);
    expect(ids[0]).toBe('1');
    expect(ids.at(-1)).toBe(String(MOST_SAVED));
  });
});

describe('MyStops', () => {
  it('remembers stops between visits', () => {
    const storage = memory();
    const first = new MyStops(storage);
    first.toggle('101');
    first.toggle('205');
    const later = new MyStops(storage);
    expect(later.saved).toEqual(['101', '205']);
    expect(later.has('205')).toBe(true);
  });

  it('tells the map when the list changes', () => {
    const stops = new MyStops(memory());
    let changes = 0;
    stops.onChange = () => changes++;
    stops.toggle('101');
    stops.toggle('101');
    expect(changes).toBe(2);
    expect(stops.saved).toEqual([]);
  });

  it('still works where the browser blocks storage', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    const stops = new MyStops(blocked);
    stops.toggle('101');
    expect(stops.saved).toEqual(['101']);
  });
});

describe('savedFirst', () => {
  it('lists saved stops first, each group still in its own order', () => {
    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta'];
    expect(savedFirst(names, (n) => n === 'Charlie' || n === 'Alpha')).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta']);
  });

  it('leaves the list alone when nothing is saved', () => {
    expect(savedFirst([3, 1, 2], () => false)).toEqual([3, 1, 2]);
  });
});
