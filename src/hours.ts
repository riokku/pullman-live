// Turns OpenStreetMap opening hours into something friendly to read.

const DAY_NAMES: Record<string, string> = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun', PH: 'Holidays' };

/** "Mo-Fr 07:00-21:00; Sa 08:00-17:00" → "Mon–Fri 7am–9pm\nSat 8am–5pm" */
export function friendlyHours(hours: string): string {
  if (hours.trim() === '24/7') return 'Open 24 hours';
  const time = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h)) return t;
    const suffix = h % 24 < 12 ? 'am' : 'pm';
    const hour = ((h + 11) % 12) + 1;
    return m ? `${hour}:${String(m).padStart(2, '0')}${suffix}` : `${hour}${suffix}`;
  };
  return hours
    .split(';')
    .map((rule) => rule.trim())
    .filter(Boolean)
    .map((rule) => rule
      .replace(/\bMo-Su\b/, 'Every day')
      .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DAY_NAMES[d])
      .replace(/(\d{1,2}:\d{2})-(\d{1,2}:\d{2})/g, (_, a: string, b: string) => `${time(a)}–${time(b)}`)
      .replace(/(\w)-(\w)/g, '$1–$2')
      .replace(/\boff\b/, 'closed'))
    .map((rule) => (/^\d/.test(rule) ? `Every day ${rule}` : rule))
    .join('\n');
}

const DAY_CODES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Whether a place is open at a time, from its OpenStreetMap opening hours.
 * `weekday` is 0 for Sunday; `minutes` is minutes after midnight.
 * Undefined when the hours use something this doesn't understand (like "sunrise").
 */
export function isOpenAt(hours: string, weekday: number, minutes: number): boolean | undefined {
  const week = parseWeek(hours);
  if (!week) return undefined;
  if (week[weekday].some(([a, b]) => a <= minutes && minutes < b)) return true;
  // Late opening from the day before, like "Fri 17:00-02:00".
  const yesterday = week[(weekday + 6) % 7];
  return yesterday.some(([a, b]) => b > 1440 && a <= minutes + 1440 && minutes + 1440 < b);
}

/**
 * "Open now · closes 9 pm" or "Closed · opens 10 am", for a place's card.
 * Undefined when there are no hours or they can't be read.
 */
/** Within this many minutes of closing or opening, the card says "soon". */
export const SOON_MINUTES = 60;

export function openingLine(hours: string | undefined, weekday: number, minutes: number): { open: boolean; soon?: boolean; text: string } | undefined {
  if (!hours) return undefined;
  const week = parseWeek(hours);
  if (!week) return undefined;
  const open = isOpenAt(hours, weekday, minutes)!;
  if (open) {
    // Find when the current opening ends, today or from last night.
    const today = week[weekday].find(([a, b]) => a <= minutes && minutes < b);
    const lastNight = week[(weekday + 6) % 7].find(([a, b]) => b > 1440 && a <= minutes + 1440 && minutes + 1440 < b);
    const end = today ? today[1] : lastNight![1] - 1440;
    if (week.every((day) => day.some(([a, b]) => a === 0 && b >= 1440))) return { open, text: 'Open now · 24 hours' };
    // If it opens again right as it closes (like "00:00-24:00" every day), it never really closes.
    const reopens = week[((weekday + Math.floor(end / 1440)) % 7)].some(([a]) => a === end % 1440);
    if (reopens) return { open, text: 'Open now' };
    const left = end - minutes;
    if (left <= SOON_MINUTES) return { open, soon: true, text: `Closing soon · closes ${clock(end)} (in ${left} min)` };
    return { open, text: `Open now · closes ${clock(end)}` };
  }
  const later = week[weekday].filter(([a]) => a > minutes).sort((x, y) => x[0] - y[0])[0];
  if (later) {
    const wait = later[0] - minutes;
    if (wait <= SOON_MINUTES) return { open, soon: true, text: `Opening soon · opens ${clock(later[0])} (in ${wait} min)` };
    return { open, text: `Closed · opens ${clock(later[0])}` };
  }
  for (let ahead = 1; ahead <= 7; ahead++) {
    const day = (weekday + ahead) % 7;
    const first = [...week[day]].sort((x, y) => x[0] - y[0])[0];
    if (!first) continue;
    const wait = ahead * 1440 + first[0] - minutes;
    if (wait <= SOON_MINUTES) return { open, soon: true, text: `Opening soon · opens ${clock(first[0])} (in ${wait} min)` };
    return { open, text: `Closed · opens ${ahead === 1 ? 'tomorrow' : FULL_DAY_NAMES[day]} ${clock(first[0])}` };
  }
  return { open, text: 'Closed' };
}

const FULL_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** 1290 → "9:30 pm", 540 → "9 am", 1440 → "midnight" */
function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  if (m === 0) return 'midnight';
  if (m === 720) return 'noon';
  const h = Math.floor(m / 60), min = m % 60;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${min ? `:${String(min).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

/** Each day's opening times as [start, end) minutes; an end past 1440 runs into the next day. */
function parseWeek(hours: string): [number, number][][] | null {
  const text = hours.trim();
  if (text === '24/7') return Array.from({ length: 7 }, () => [[0, 1440] as [number, number]]);
  const week: [number, number][][] = Array.from({ length: 7 }, () => []);
  // Rules are split by ";" — and sometimes by ", " before the next set of days.
  const rules = text.split(/;|,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/).map((r) => r.trim()).filter(Boolean);
  for (const rule of rules) {
    const match = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/.exec(rule);
    if (!match) return null;
    const [, daySpec, timeSpec] = match;
    const days = daySpec ? parseDays(daySpec) : [0, 1, 2, 3, 4, 5, 6];
    if (!days) return null;
    if (daySpec && /^PH\b/.test(daySpec) && days.length === 0) continue; // public holidays only
    const times = timeSpec.trim();
    let intervals: [number, number][] = [];
    if (/^(off|closed)$/i.test(times)) intervals = [];
    else if (times === '24/7' || times === '') intervals = [[0, 1440]];
    else {
      for (const range of times.split(',')) {
        const t = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\+?$/.exec(range.trim());
        if (!t) return null;
        const start = Number(t[1]) * 60 + Number(t[2]);
        let end = Number(t[3]) * 60 + Number(t[4]);
        if (end <= start) end += 1440;
        intervals.push([start, end]);
      }
    }
    // A later rule replaces earlier ones for the days it names.
    for (const d of days) week[d] = intervals;
  }
  return week;
}

function parseDays(spec: string): number[] | null {
  const days = new Set<number>();
  for (const part of spec.split(',').filter(Boolean)) {
    if (part === 'PH') continue;
    const [a, b] = part.split('-');
    const from = DAY_CODES.indexOf(a), to = b ? DAY_CODES.indexOf(b) : from;
    if (from < 0 || to < 0) return null;
    for (let d = from; ; d = (d + 1) % 7) {
      days.add(d);
      if (d === to) break;
    }
  }
  return [...days];
}
