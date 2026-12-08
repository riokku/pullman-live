import { describe, expect, it } from 'vitest';
import { seasonFor } from '../src/seasons';

describe('seasonFor', () => {
  it('follows the year in Pullman', () => {
    expect(seasonFor(new Date('2026-12-08T18:00:00Z'))).toBe('winter');
    expect(seasonFor(new Date('2026-04-15T18:00:00Z'))).toBe('spring');
    expect(seasonFor(new Date('2026-07-04T18:00:00Z'))).toBe('summer');
    expect(seasonFor(new Date('2026-10-20T18:00:00Z'))).toBe('fall');
    expect(seasonFor(new Date('2026-03-05T18:00:00Z'))).toBe('winter');
  });

  it('uses Pullman dates, not UTC', () => {
    // 7 pm on 19 September in Pullman is already the 20th in UTC.
    expect(seasonFor(new Date('2026-09-20T02:00:00Z'))).toBe('summer');
  });
});
