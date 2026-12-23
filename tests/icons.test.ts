import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARS } from '../src/drive/cars';
import { RIDERS } from '../src/drive/chatter';
import { ICON_COLUMNS, ICONS, iconParts, iconPlace, setIconText } from '../src/icons';

/** Every TypeScript file under `folder`. */
const sources = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
  const path = join(folder, entry.name);
  return entry.isDirectory() ? sources(path) : path.endsWith('.ts') ? [path] : [];
});

describe('painted icons', () => {
  it('splits words into text and icons, in order', () => {
    expect(iconParts('🏁 Lap · 🏆 New best!')).toEqual([{ icon: 'flag' }, ' Lap · ', { icon: 'trophy' }, ' New best!']);
    expect(iconParts('Main & <b>Grand</b>')).toEqual(['Main & <b>Grand</b>']);
    expect(iconParts('')).toEqual([]);
  });

  it('keeps joined symbols whole, and drops the "show as a picture" mark', () => {
    expect(iconParts('🧑‍🌾')).toEqual([{ icon: 'farmer' }]);
    expect(iconParts('❄️ Snow')).toEqual([{ icon: 'snow' }, ' Snow']);
    expect(iconParts('☂🌧')).toEqual([{ icon: 'rain' }, { icon: 'rain' }]);
  });

  it('leaves plain typographic symbols and unknown emoji alone', () => {
    const words = '✕ × · ☰ ↺ ◀ B/○ X/□ 🦅';
    expect(iconParts(words)).toEqual([words]);
  });

  it('has an icon for every car and every kind of passenger', () => {
    for (const { emoji } of [...CARS, ...RIDERS]) expect(iconParts(emoji), emoji).toEqual([{ icon: expect.any(String) }]);
  });

  it('has an icon for every emoji the interface uses', () => {
    const missing = sources('src').filter((path) => !/chatter\.ts$|groupLife\.ts$/.test(path)).flatMap((path) =>
      iconParts(readFileSync(path, 'utf8')).filter((part) => typeof part === 'string')
        .flatMap((text) => (text as string).match(/[\u{1F300}-\u{1FAFF}]/gu) ?? []).map((symbol) => `${path}: ${symbol}`));
    expect(missing).toEqual([]);
  });

  it('gives each icon its own place on a sheet of 8 by 6', () => {
    const names = Object.keys(ICONS) as (keyof typeof ICONS)[];
    const places = names.map((name) => iconPlace(name)).map(({ column, row }) => `${column},${row}`);
    expect(new Set(places).size).toBe(names.length);
    expect(ICON_COLUMNS).toBe(8);
    expect(Math.ceil(names.length / ICON_COLUMNS)).toBe(6);
  });
});

describe('setIconText', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('only touches the page when the words change, and hides icons from screen readers', () => {
    const made: Record<string, string>[] = [];
    vi.stubGlobal('document', { createElement: () => {
      const attributes: Record<string, string> = {};
      made.push(attributes);
      return { style: { setProperty() {} }, setAttribute: (name: string, value: string) => { attributes[name] = value; } };
    } });
    const replaceChildren = vi.fn();
    const el = { replaceChildren } as unknown as Element;
    setIconText(el, '🏁 Go!');
    setIconText(el, '🏁 Go!');
    expect(replaceChildren).toHaveBeenCalledTimes(1);
    expect(made).toEqual([{ 'aria-hidden': 'true' }]);
    setIconText(el, '');
    expect(replaceChildren).toHaveBeenLastCalledWith();
  });
});
