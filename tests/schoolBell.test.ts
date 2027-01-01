import { describe, expect, it } from 'vitest';
import { MARKS, SchoolBell } from '../src/drive/schoolBell';

const DT = 1 / 60;
/** Runs the clock on, collecting what the passenger says; gives back how many marks went. */
function wait(bell: SchoolBell, seconds: number, said: string[] = []): number {
  let lost = 0;
  for (let t = 0; t < seconds; t += DT) {
    if (bell.update(DT)) lost++;
    const line = bell.remark();
    if (line) said.push(line);
  }
  return lost;
}

describe('the race to class', () => {
  it('costs nothing before the bell, then a mark every few seconds, down to none', () => {
    const bell = new SchoolBell(100);
    expect(wait(bell, 99)).toBe(0);
    expect(bell.rung).toBe(false);
    expect(bell.left).toBe(MARKS);
    expect(wait(bell, 2)).toBe(1);
    expect(bell.rung).toBe(true);
    expect(wait(bell, 6)).toBe(2);
    wait(bell, 60);
    expect(bell.left).toBe(0);
  });

  it('warns you in the last few seconds', () => {
    const bell = new SchoolBell(60);
    wait(bell, 40);
    expect(bell.wobble).toBeLessThan(0.7);
    wait(bell, 8);
    expect(bell.wobble).toBeGreaterThan(0.7);
  });

  it('has the passenger say each thing once, ending with the bell', () => {
    const said: string[] = [];
    wait(new SchoolBell(125), 140, said);
    expect(said).toHaveLength(6);
    expect(new Set(said).size).toBe(6);
    expect(said[0]).toContain('alarm');
    expect(said.at(-1)).toContain('bell');
  });

  it('says only the latest thing when time has jumped on', () => {
    const bell = new SchoolBell(125);
    bell.remark();
    bell.update(70);
    expect(bell.remark()).toContain('exam');
    expect(bell.remark()).toBeNull();
  });
});
