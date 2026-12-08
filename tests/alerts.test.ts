import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { ServiceAlerts } from '../src/transit/alerts';
import { decodeAlerts, type ServiceAlert } from '../src/transit/gtfsRealtime';
import { encode } from './protobufWriter';

describe('decodeAlerts', () => {
  it("reads Pullman Transit's real alert feed", () => {
    // Saved on 7 Dec 2026: the Kamiaken Street closure.
    const [alert, ...rest] = decodeAlerts(new Uint8Array(readFileSync(new URL('./alerts-sample.pb', import.meta.url))));
    expect(rest).toHaveLength(0);
    expect(alert).toMatchObject({
      id: '75483',
      header: 'Kamiaken Street Closure on December 7',
      agencies: ['113'], routes: [], stops: [],
      periods: [{ start: 1796630400, end: 1796716799 }],
      cause: 1, effect: 8, url: undefined,
    });
    expect(alert.description).toContain('Porch Light Pizza (for Silver Route) + Neill Library');
  });

  it('reads routes, stops, trips, a link and picks the English text', () => {
    const translated = (...pairs: [string, string][]) => pairs.map(([text, lang]) => [1, [[1, text], [2, lang]]] as [number, [number, string][]]);
    const bytes = encode([
      [1, [[1, '2.0']]],
      [2, [[1, 'a1'], [5, [
        [5, [[2, 'R1']]],
        [5, [[5, 'stop-9']]],
        [5, [[4, [[1, 'trip-3'], [5, 'R2']]]]],
        [7, 4],
        [8, translated(['https://example.org/detour', 'en'])],
        [10, translated(['Desvío', 'es'], ['Detour on Main', 'en'])],
      ]]]],
    ]);
    expect(decodeAlerts(bytes)[0]).toMatchObject({
      id: 'a1', routes: ['R1', 'R2'], stops: ['stop-9'], trips: ['trip-3'], effect: 4,
      url: 'https://example.org/detour', header: 'Detour on Main', description: '', periods: [],
    });
  });
});

const data: TransitData = {
  publisher: 'test', version: '1', fetched: '2026-12-07',
  routes: [{ id: 'R', name: 'Silver', short: 'S', color: '#aaa', textColor: '#fff' }],
  shapes: {},
  stops: [
    { id: 's0', name: 'Porch Light Pizza', x: 0, z: 0 },
    { id: 's1', name: 'Neill Library', x: 0, z: 0 },
    { id: 's2', name: 'Main', x: 0, z: 0 },
    { id: 's3', name: 'Safeway', x: 0, z: 0 },
  ],
  trips: [], services: [], exceptions: [],
};

function alert(fields: Partial<ServiceAlert>): ServiceAlert {
  return { id: 'x', periods: [], agencies: [], routes: [], stops: [], trips: [], header: 'Heads up', description: '', ...fields };
}

describe('ServiceAlerts', () => {
  it('only counts alerts in effect now', () => {
    const alerts = new ServiceAlerts(data);
    alerts.use([
      alert({ id: 'past', periods: [{ start: 100, end: 200 }] }),
      alert({ id: 'now', periods: [{ start: 100, end: 400 }] }),
      alert({ id: 'open-ended', periods: [{ start: 250 }] }),
      alert({ id: 'always' }),
      alert({ id: 'later', periods: [{ start: 1000 }] }),
    ]);
    expect(alerts.active(300).map((a) => a.id)).toEqual(['now', 'open-ended', 'always']);
  });

  it('finds stops named in the text, but not short names that could match by accident', () => {
    const alerts = new ServiceAlerts(data);
    alerts.use([alert({
      agencies: ['113'],
      description: 'Two bus stops will be closed: Porch Light Pizza (for Silver Route) + Neill Library. Main Street is open.',
    })]);
    expect([...alerts.affectedStops()]).toEqual([0, 1]);
    expect(alerts.forStop(1, [])[0].reason).toBe('mentioned');
    expect(alerts.forStop(3, [])).toEqual([]);
    expect(alerts.general()).toHaveLength(1);
  });

  it('links alerts to stops by id and by route', () => {
    const alerts = new ServiceAlerts(data);
    alerts.use([alert({ id: 'stop', stops: ['s3'] }), alert({ id: 'route', routes: ['R'] })]);
    expect(alerts.forStop(3, ['R']).map((a) => [a.alert.id, a.reason])).toEqual([['stop', 'stop'], ['route', 'route']]);
    expect(alerts.forStop(2, []).map((a) => a.alert.id)).toEqual([]);
    expect([...alerts.affectedRoutes()]).toEqual(['R']);
    expect(alerts.general()).toEqual([]);
  });

  it('ignores alerts with no text', () => {
    const alerts = new ServiceAlerts(data);
    alerts.use([alert({ header: '', description: '' })]);
    expect(alerts.active()).toEqual([]);
  });
});
