/** Within this many seconds of the timetable, a bus counts as on time. */
export const ON_TIME_WITHIN = 120;

/**
 * How a bus is running against its timetable, from its live delay in seconds
 * (positive is late): "On time", "4 min late" or "3 min early".
 */
export function punctuality(delay: number): string {
  if (Math.abs(delay) < ON_TIME_WITHIN) return 'On time';
  return `${Math.round(Math.abs(delay) / 60)} min ${delay > 0 ? 'late' : 'early'}`;
}
