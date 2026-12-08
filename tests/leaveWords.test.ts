import { describe, expect, it } from 'vitest';
import { leaveWords } from '../src/plan/plannerUi';

describe('leaveWords', () => {
  const noon = 12 * 3600;

  it('counts down when leaving now', () => {
    expect(leaveWords(noon + 4 * 60, noon, true)).toBe('Leave in 4 min');
    expect(leaveWords(noon + 20, noon, true)).toBe('Leave now');
    expect(leaveWords(noon - 30, noon, true)).toBe('Leave now');
  });

  it('gives the clock time when it is an hour or more away, or a time was chosen', () => {
    expect(leaveWords(noon + 90 * 60, noon, true)).toBe('Leave by 1:30 pm');
    expect(leaveWords(noon + 4 * 60, noon, false)).toBe('Leave by 12:04 pm');
  });
});
