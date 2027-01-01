import { describe, expect, it } from 'vitest';
import { atTheCougar, capInAir, families, graduationNoon, graduationOn, onLawn, SLEEVES, STEPS, throwers } from '../src/graduation';

const open = () => true;
/** How far out from the foot of the steps a place is. */
const out = ({ x, z }: { x: number; z: number }) => (x - STEPS.x) * STEPS.out.x + (z - STEPS.z) * STEPS.out.z;

describe('graduation day', () => {
  it('is the second Saturday in May, in the daytime in Pullman', () => {
    expect(graduationOn(new Date('2026-05-09T19:00:00Z'))).toBe(true);
    expect(graduationOn(new Date('2027-05-08T19:00:00Z'))).toBe(true);
    expect(graduationOn(new Date('2027-05-01T19:00:00Z'))).toBe(false);
    expect(graduationOn(new Date('2027-05-08T12:00:00Z'))).toBe(false); // (5 in the morning)
    expect(graduationOn(new Date('2027-05-09T01:00:00Z'))).toBe(false); // (6 that evening)
    for (let year = 2026; year < 2036; year++) expect(graduationOn(graduationNoon(new Date(Date.UTC(year, 0, 1)))), String(year)).toBe(true);
  });

  it('keeps everyone at Beasley on the lawn, not in the steps', () => {
    for (const phone of [true, false]) for (const v of [...throwers(phone), ...families(open, phone)]) expect(out(v)).toBeGreaterThan(0.5);
    expect(out(onLawn(7, 4))).toBeCloseTo(4, 1);
  });

  it('dresses every graduate’s sleeves to match the gown', () => {
    const all = [...throwers(false), ...families(open, false), ...atTheCougar(open, false)], graduates = all.filter((v) => v.worn);
    expect(graduates.length).toBeGreaterThan(20);
    for (const g of graduates) expect(g.colour).toBe(SLEEVES[g.worn as keyof typeof SLEEVES]);
    for (const gown of ['bachelor', 'master', 'doctor', 'capless']) expect(graduates.some((g) => g.worn === gown), gown).toBe(true);
  });

  it('has fewer people on a phone, and none where there’s a tree', () => {
    const many = (phone: boolean) => throwers(phone).length + families(open, phone).length + atTheCougar(open, phone).length;
    expect(many(true)).toBeLessThan(many(false) * 0.7);
    expect(families(() => false, false).some((v) => v.act === 'chat')).toBe(false);
  });

  it('throws the caps up and brings them back down onto their heads', () => {
    for (let n = 0; n < 12; n++) {
      let highest = 0, flying = 0;
      for (let t = 0; t < 8.5; t += 0.05) { const air = capInAir(t, n); if (air) { flying++; highest = Math.max(highest, air.up); expect(air.up).toBeGreaterThanOrEqual(0); } }
      expect(highest).toBeGreaterThan(3);
      expect(flying).toBeLessThan(60);
      expect(capInAir(8.4, n)).toBeNull();
    }
  });
});
