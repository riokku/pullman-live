// Downloads Pullman Transit's published schedule (GTFS, from GMV Syncromatics,
// which runs the city's bus tracker) and writes public/data/transit.json:
// routes with their colours and paths, stops, and every trip's stop times.
import { writeFile, mkdir } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { toLocal } from './area.mjs';

const GTFS_URL = 'https://pullmanbusbeacon.com/gtfs.zip';

/** Minimal CSV parser that handles quoted fields. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  const keys = header.map((h) => h.replace(/^﻿/, '').trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])));
}

const toSeconds = (hms) => {
  const [h, m, s] = hms.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};
const round = (v) => Math.round(v * 10) / 10;

const res = await fetch(GTFS_URL);
if (!res.ok) throw new Error(`${GTFS_URL} -> ${res.status}`);
const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
const table = (name) => (files[name] ? parseCsv(strFromU8(files[name])) : []);

const feedInfo = table('feed_info.txt')[0] ?? {};

const routes = table('routes.txt').map((r) => ({
  id: r.route_id,
  name: r.route_long_name || r.route_short_name,
  short: r.route_short_name,
  color: '#' + (r.route_color || '888888'),
  textColor: '#' + (r.route_text_color || 'FFFFFF'),
}));

// Paths: local x/z points and the distance along the path at each point.
const shapePoints = new Map();
for (const p of table('shapes.txt')) {
  if (!shapePoints.has(p.shape_id)) shapePoints.set(p.shape_id, []);
  shapePoints.get(p.shape_id).push(p);
}
const shapes = {};
for (const [id, pts] of shapePoints) {
  pts.sort((a, b) => Number(a.shape_pt_sequence) - Number(b.shape_pt_sequence));
  const p = [], d = [];
  let dist = 0;
  let prev;
  for (const pt of pts) {
    const l = toLocal(Number(pt.shape_pt_lat), Number(pt.shape_pt_lon));
    if (prev) dist += Math.hypot(l.x - prev.x, l.z - prev.z);
    prev = l;
    p.push(round(l.x), round(l.z));
    d.push(pt.shape_dist_traveled ? round(Number(pt.shape_dist_traveled)) : round(dist));
  }
  shapes[id] = { p, d };
}

const stopIndex = new Map();
const stops = table('stops.txt')
  .filter((s) => s.location_type === '' || s.location_type === '0')
  .map((s, i) => {
    stopIndex.set(s.stop_id, i);
    const l = toLocal(Number(s.stop_lat), Number(s.stop_lon));
    return { id: s.stop_id, name: s.stop_name, x: round(l.x), z: round(l.z) };
  });

const stopTimes = new Map();
for (const st of table('stop_times.txt')) {
  if (!stopTimes.has(st.trip_id)) stopTimes.set(st.trip_id, []);
  stopTimes.get(st.trip_id).push(st);
}

const trips = table('trips.txt').map((t) => {
  const times = (stopTimes.get(t.trip_id) ?? [])
    .sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence))
    .map((st) => [
      stopIndex.get(st.stop_id),
      toSeconds(st.arrival_time || st.departure_time),
      st.shape_dist_traveled ? round(Number(st.shape_dist_traveled)) : -1,
      Number(st.stop_sequence),
    ]);
  return {
    id: t.trip_id, route: t.route_id, service: t.service_id, shape: t.shape_id,
    headsign: t.trip_headsign, block: t.block_id, times,
  };
}).filter((t) => t.times.length > 1);

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const services = table('calendar.txt').map((c) => ({
  id: c.service_id,
  days: DAYS.map((d) => c[d] === '1'),
  start: c.start_date,
  end: c.end_date,
}));
const exceptions = table('calendar_dates.txt').map((c) => ({
  service: c.service_id, date: c.date, added: c.exception_type === '1',
}));

await mkdir('public/data', { recursive: true });
await writeFile('public/data/transit.json', JSON.stringify({
  publisher: feedInfo.feed_publisher_name ?? '',
  version: feedInfo.feed_version ?? '',
  fetched: new Date().toISOString().slice(0, 10),
  routes, shapes, stops, trips, services, exceptions,
}));
console.log(`routes ${routes.length}, shapes ${Object.keys(shapes).length}, stops ${stops.length}, trips ${trips.length}, services ${services.length}`);
