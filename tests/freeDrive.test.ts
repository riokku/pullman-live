import { describe, expect, it } from 'vitest';
import { COUNTS_AS_JUMP, FreeDriveTally } from '../src/drive/freeDrive';

describe('free drive tally', () => {
  it('starts with a tip about what free drive is', () => {
    expect(new FreeDriveTally().words()).toBe('🌳 Free drive: no clock, no passengers. Cruise around town, smash things and look for golden lentils');
  });

  it('counts smashes, keeps the best jump and the top speed', () => {
    const tally = new FreeDriveTally();
    tally.smash();
    tally.smash();
    tally.jump(0.8);
    tally.jump(0.5);
    tally.speed(20);
    tally.speed(-25);
    tally.speed(10);
    expect(tally.smashed).toBe(2);
    expect(tally.bestAir).toBe(0.8);
    expect(tally.topSpeed).toBe(25);
    expect(tally.words()).toBe('🌳 Free drive · 💥 2 smashed · 🛫 best jump 0.8 s · 🏁 top speed 56 mph');
  });

  it('ignores tiny hops and crawling', () => {
    const tally = new FreeDriveTally();
    tally.jump(COUNTS_AS_JUMP - 0.05);
    tally.speed(1);
    expect(tally.bestAir).toBe(0);
    expect(tally.words()).toContain('Cruise around town');
  });
});
