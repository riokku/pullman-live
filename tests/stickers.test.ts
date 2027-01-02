import { describe, expect, it } from 'vitest';
import { bestKeyFor, BestScore } from '../src/drive/best';
import { BestRun, type BusRoute } from '../src/drive/busRun';
import { BestErrand, ERRANDS } from '../src/drive/errands';
import { fightSticker, STICKERS, StickerAlbum } from '../src/drive/stickers';
import { FIGHT_STICKERS, bestWins, recordWin } from '../src/invasion/wins';
import { PLACE_KINDS, PLACES } from '../src/invasion/places';
import { BestLap, DOWNTOWN } from '../src/drive/timeTrial';

const memory = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
};
const route = { id: 'campus', stops: Array(11).fill({}) } as unknown as BusRoute;
const sticker = (id: string) => STICKERS.find((s) => s.id === id)!;
const names = (stickers: readonly { id: string }[]) => stickers.map((s) => s.id);

function start(storage = memory(), lentils = { found: 0 }, jumps = { done: 0 }) {
  return { storage, lentils, jumps, album: new StickerAlbum(lentils, jumps, () => route, storage) };
}

describe('the sticker album', () => {
  it('has a sticker for every errand, and no two the same', () => {
    expect(names(STICKERS)).toEqual(expect.arrayContaining(names(ERRANDS)));
    expect(new Set(names(STICKERS)).size).toBe(STICKERS.length);
  });

  it('gives a sticker for two stars and a gold one for three, each once', () => {
    const { album, storage } = start(), best = new BestErrand(ERRANDS[0], storage), its = sticker(ERRANDS[0].id);
    best.record(60);
    expect([album.fresh(), album.best(its)]).toEqual([[], '★☆☆ 60 points']);
    best.record(95);
    expect([names(album.fresh()), album.level(its), album.fresh()]).toEqual([[its.id], 1, []]);
    best.record(140);
    expect([names(album.fresh()), album.level(its), album.count]).toEqual([[its.id], 2, 1]);
  });

  it('counts the best of any car, and quicker laps as better', () => {
    const { album, storage } = start();
    new BestScore(storage, bestKeyFor('tractor')).record({ earned: 130, delivered: 9 });
    new BestScore(storage, bestKeyFor('taxi')).record({ earned: 20, delivered: 2 });
    const lap = (time: number) => DOWNTOWN.gates.map((_, i) => (time * (i + 1)) / DOWNTOWN.gates.length);
    new BestLap(DOWNTOWN, 'taxi', storage).record(lap(200));
    expect(names(album.fresh())).toEqual(['fares']);
    expect(album.level(sticker('fares'))).toBe(2);
    new BestLap(DOWNTOWN, 'pickup', storage).record(lap(80));
    expect([names(album.fresh()), album.best(sticker('trial'))]).toEqual([['trial'], '1:20.0']);
  });

  it('counts a bus trip by its share of the points', () => {
    const { album, storage } = start();
    new BestRun(route, storage).record(70);
    expect([names(album.fresh()), album.best(sticker('bus'))]).toEqual([['bus'], '70 out of 100 points']);
  });

  it('puts in what you did before without a fuss, and keeps it when the lentils are hidden again', () => {
    const { storage, lentils } = start();
    lentils.found = 12;
    const { album } = start(storage, lentils);
    expect([album.count, album.level(sticker('lentils')), album.fresh()]).toEqual([1, 2, []]);
    lentils.found = 0;
    expect(start(storage, lentils).album.level(sticker('lentils'))).toBe(2);
  });

  it('copes with something else saved in its place, and with nowhere to save', () => {
    const storage = memory();
    for (const odd of ['nonsense', '[]', 'null', '{"ramps":7}']) {
      storage.setItem('pullman-live:stickers', odd);
      expect(start(storage).album.count).toBe(0);
    }
    const album = new StickerAlbum({ found: 6 }, { done: 0 }, () => null, null);
    expect(album.count).toBe(1);
  });
});

describe('food fight stickers', () => {
  it('has one for every place', () => {
    for (const kind of PLACE_KINDS) { expect(sticker(fightSticker(kind))).toBeDefined(); expect(FIGHT_STICKERS[kind].where).toBe(PLACES[kind].name); }
  });

  it('gives one for a win, and a gold one for a win without being knocked down', () => {
    const { album, storage } = start(), its = sticker(fightSticker('park'));
    expect(recordWin('park', { falls: 2, time: 200 }, storage)).toBe('new');
    expect([names(album.fresh()), album.level(its), album.best(its)]).toEqual([[its.id], 1, 'won in 3:20']);
    expect(recordWin('park', { falls: 1, time: 260 }, storage)).toBeNull();
    expect(recordWin('park', { falls: 0, time: 300 }, storage)).toBe('gold');
    expect([names(album.fresh()), album.level(its), album.best(its)]).toEqual([[its.id], 2, 'won in 5:00, never knocked down']);
  });

  it('keeps the better win: fewer falls first, then the quicker', () => {
    const storage = memory(), wins: [number, number][] = [[1, 200], [1, 180], [2, 90], [0, 400], [0, 410], [1, 60]];
    const kept = wins.map(([falls, time]) => { recordWin('main', { falls, time }, storage); const { main } = bestWins(storage); return [main!.falls, main!.time]; });
    expect(kept).toEqual([[1, 200], [1, 180], [1, 180], [0, 400], [0, 400], [0, 400]]);
    expect(bestWins(storage).hill).toBeUndefined();
  });

  it('takes no notice of anything else that’s saved there', () => {
    for (const odd of ['nonsense', 'null', '[1]', '{"main":null}', '{"main":{"falls":-1,"time":9}}', '{"main":{"falls":0}}']) expect(bestWins({ getItem: () => odd, setItem: () => {} })).toEqual({});
  });
});
