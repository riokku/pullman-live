// Compares freshly downloaded map and bus data with the committed copy, for the
// weekly refresh (.github/workflows/refresh-data.yml). It writes a short summary
// for the pull request, and puts back the committed bus timetable when the only
// difference is the download date, so a quiet week makes no pull request.
//
// Usage: node tools/data-report.mjs <summary.md>
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const MAP = 'public/data/map.json';
const TRANSIT = 'public/data/transit.json';

/** Names in `after` but not in `before`, and the other way round. */
function difference(before, after) {
  const a = new Set(before), b = new Set(after);
  return { added: [...b].filter((n) => !a.has(n)).sort(), removed: [...a].filter((n) => !b.has(n)).sort() };
}

function countLine(label, before, after) {
  if (before === after) return null;
  const change = after - before;
  return `- ${label}: ${before} → ${after} (${change > 0 ? '+' : ''}${change})`;
}

function listLine(label, names) {
  if (!names.length) return null;
  const shown = names.slice(0, 12).join(', ');
  return `- ${label}: ${shown}${names.length > 12 ? `, and ${names.length - 12} more` : ''}`;
}

/** The same timetable apart from the day it was downloaded? */
export function sameTransit(before, after) {
  return JSON.stringify({ ...before, fetched: '' }) === JSON.stringify({ ...after, fetched: '' });
}

/**
 * A plain-language list of what changed between two downloads.
 * @param {{ map: any, transit: any }} before
 * @param {{ map: any, transit: any }} after
 * @returns {string[]} lines of Markdown (empty when nothing changed)
 */
export function describeChanges(before, after) {
  const lines = [];
  if (JSON.stringify(before.map) !== JSON.stringify(after.map)) {
    const placeNames = (map) => map.places.map((p) => p.n);
    const hours = (map) => new Map(map.places.map((p) => [p.n, p.h ?? '']));
    const oldHours = hours(before.map), newHours = hours(after.map);
    const newHoursFor = [...newHours].filter(([n, h]) => oldHours.has(n) && oldHours.get(n) !== h).map(([n]) => n).sort();
    const places = difference(placeNames(before.map), placeNames(after.map));
    lines.push('**Map (OpenStreetMap)**', '', ...[
      countLine('Buildings', before.map.buildings.length, after.map.buildings.length),
      countLine('Streets and paths', before.map.roads.length, after.map.roads.length),
      countLine('Parks, fields and other areas', before.map.areas.length, after.map.areas.length),
      countLine('Shops, restaurants and other places', before.map.places.length, after.map.places.length),
      listLine('New places', places.added),
      listLine('Places gone', places.removed),
      listLine('Opening hours changed', newHoursFor),
    ].filter(Boolean));
    if (lines.length === 2) lines.push('- Small changes to shapes or details (same numbers of everything).');
    lines.push('');
  }
  if (!sameTransit(before.transit, after.transit)) {
    const routes = difference(before.transit.routes.map((r) => r.name), after.transit.routes.map((r) => r.name));
    const stops = difference(before.transit.stops.map((s) => s.name), after.transit.stops.map((s) => s.name));
    const start = lines.length;
    lines.push('**Bus timetable (Pullman Transit)**', '', ...[
      before.transit.version !== after.transit.version ? `- Timetable: "${before.transit.version}" → "${after.transit.version}"` : null,
      countLine('Routes', before.transit.routes.length, after.transit.routes.length),
      listLine('New routes', routes.added),
      listLine('Routes gone', routes.removed),
      countLine('Stops', before.transit.stops.length, after.transit.stops.length),
      listLine('New stops', stops.added),
      listLine('Stops gone', stops.removed),
      countLine('Trips', before.transit.trips.length, after.transit.trips.length),
    ].filter(Boolean));
    if (lines.length === start + 2) lines.push('- Small timetable changes (times or route shapes; same numbers of everything).');
    lines.push('');
  }
  return lines;
}

function main() {
  const out = process.argv[2];
  if (!out) throw new Error('Usage: node tools/data-report.mjs <summary.md>');
  const committed = (path) => execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8', maxBuffer: 256 << 20 });
  const before = { map: JSON.parse(committed(MAP)), transit: JSON.parse(committed(TRANSIT)) };
  const after = { map: JSON.parse(readFileSync(MAP, 'utf8')), transit: JSON.parse(readFileSync(TRANSIT, 'utf8')) };
  // Only the download date changed: keep the committed file, so nothing shows as changed.
  if (sameTransit(before.transit, after.transit)) writeFileSync(TRANSIT, committed(TRANSIT));
  const lines = describeChanges(before, after);
  const changed = lines.length > 0;
  writeFileSync(out, [
    'The weekly refresh found new map or bus data. This pull request was made automatically.',
    '',
    ...lines,
    '## How to test',
    '',
    '1. Open the preview link for this pull request (if one appears below), or wait until it\'s merged and open https://pullman-live.chrisistinson.workers.dev.',
    '2. Look around the places listed above and check they look right.',
    '3. If it looks good, merge it. If something looks wrong, close it: next week\'s refresh will try again.',
    '',
  ].join('\n'));
  console.log(changed ? lines.join('\n') : 'Nothing changed.');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
