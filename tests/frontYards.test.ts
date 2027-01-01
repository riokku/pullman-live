import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { placeStreetProps } from '../src/drive/smashables';
import { buildFrontYards } from '../src/frontYards';
import { TownTiles } from '../src/townTiles';

const street: MapRoad = { k: 'minor', w: 7, p: [0, 0, 400, 0], n: 'Test Street' } as MapRoad;
const always = () => true, slope = (x: number) => x / 10;

describe("the yards' fences, mailboxes and bins on the map", () => {
  const props = placeStreetProps([street], always, always);

  it('are the very ones you can knock over when driving', () => {
    const yards = buildFrontYards(props, slope);
    expect(yards.map(({ mesh }) => mesh.name)).toEqual(['yard-fences', 'yard-mailboxs', 'yard-bins']);
    expect(yards.reduce((n, { spots }) => n + spots.length, 0)).toBe(props.filter((p) => ['fence', 'mailbox', 'bin'].includes(p.kind)).length);
    for (const { mesh, spots } of yards) {
      expect(spots.length).toBeGreaterThan(0);
      const m = new THREE.Matrix4();
      spots.forEach((p, i) => { mesh.getMatrixAt(i, m); expect(m.elements[13]).toBeCloseTo(slope(p.x), 4); }); // on the ground
    }
  });

  it('are simple or nothing at all from far off, to spare phones', () => {
    for (const { mesh, far } of buildFrontYards(props, slope)) expect(far().getAttribute('position').count).toBeLessThan(mesh.geometry.getAttribute('position').count / 8);
  });

  it('move back behind a sidewalk, each garden in one line', () => {
    const sidewalk = (_x: number, z: number) => Math.abs(z) > 6.5;
    const fences = placeStreetProps([street], sidewalk, always).filter((p) => p.kind === 'fence');
    expect(fences.length).toBe(props.filter((p) => p.kind === 'fence').length);
    for (const f of fences) expect(Math.abs(f.z)).toBeCloseTo(3.5 + 2.4 + 0.7);
  });

  it('have no scraps of fence a panel or two long', () => {
    const gappy = (x: number) => x % 6 > 1.3; // never room for more than two panels together
    expect(placeStreetProps([street], gappy, always).some((p) => p.kind === 'fence')).toBe(false);
  });

  it('can be hidden while the driving game draws them', () => {
    const tiles = new TownTiles(), [{ mesh, spots }, other] = buildFrontYards(props, slope);
    tiles.add(mesh, spots);
    tiles.add(other.mesh, other.spots);
    tiles.show([mesh], false);
    for (const tile of tiles.group.children) expect(tile.visible).toBe(tile.name !== 'yard-fences-tile');
  });
});
