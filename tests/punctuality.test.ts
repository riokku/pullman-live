import { describe, expect, it } from 'vitest';
import { punctuality } from '../src/transit/punctuality';

describe('punctuality', () => {
  it('calls anything under two minutes either way on time', () => {
    expect(punctuality(0)).toBe('On time');
    expect(punctuality(119)).toBe('On time');
    expect(punctuality(-119)).toBe('On time');
  });

  it('says how many minutes late or early, rounded', () => {
    expect(punctuality(120)).toBe('2 min late');
    expect(punctuality(250)).toBe('4 min late');
    expect(punctuality(-180)).toBe('3 min early');
  });
});
