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
