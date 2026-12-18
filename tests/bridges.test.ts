import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import type { Terrain } from '../src/terrain';
import { BRIDGE_PIECES, BridgeDecks, withRoadBridges, bridgeLayout, bridgeSpans, buildBridges, type BridgePieces } from '../src/bridges';
import { buildBridgePieces } from '../src/bridgeKit';

/** A creek bed: flat banks at 10 m, dropping to 4 m between x = 10 and x = 50. */
const creek = (x: number) => (x > 10 && x < 50 ? 4 : 10);
const heightAt = (x: number) => creek(x);
const mapWith = (...roads: MapRoad[]) => ({ roads } as unknown as MapData);

const road: MapRoad = { k: 'major', w: 10, p: [0, 0, 60, 0], b: 1 };
const path: MapRoad = { k: 'path', w: 1.5, p: [0, 20, 60, 20], b: 1 };

describe('bridgeSpans', () => {
  it('takes only the bridges, footpaths widened to at least 2 m', () => {
    const spans = bridgeSpans(mapWith(road, path, { k: 'minor', w: 7, p: [0, 0, 10, 0] }), heightAt);
    expect(spans).toHaveLength(2);
    expect(spans[0]).toMatchObject({ foot: false, width: 10, h0: 10, h1: 10, total: 60 });
    expect(spans[1]).toMatchObject({ foot: true, width: 2 });
  });
});

describe('bridgeLayout', () => {
  const [span] = bridgeSpans(mapWith(road), heightAt);
  const parts = bridgeLayout(span, heightAt);
  const of = (piece: string) => parts.filter((p) => p.piece === piece);

  it('lays deck and railings on both sides along the whole bridge, about every 3 m', () => {
    expect(of('road_deck')).toHaveLength(20);
    expect(of('road_rail')).toHaveLength(40);
    const zs = new Set(of('road_rail').map((p) => p.z.toFixed(2)));
    expect([...zs].sort()).toEqual(['-5.15', '5.15']);
    // The railings stretched to fill the bridge exactly.
    expect(of('road_rail').every((p) => p.sz === 1)).toBe(true);
  });

  it('keeps the deck just under the road strip, pointing along the bridge', () => {
    for (const p of of('road_deck')) {
      expect(p.y).toBeCloseTo(10.31);
      expect(p.heading).toBeCloseTo(Math.PI / 2);
    }
  });

  it('puts a block under each end, reaching back under the bank and below the land', () => {
    const ends = of('abutment');
    expect(ends.map((p) => p.x)).toEqual([0, 60]);
    // Each faces into the bridge: the block's back reaches out under the bank.
    expect(ends[0].heading).toBeCloseTo(Math.PI / 2);
    expect(ends[1].heading).toBeCloseTo(-Math.PI / 2);
    expect(ends[0].sy).toBeGreaterThanOrEqual(2.5);
  });

  it('puts piers under a long bridge, down to the creek bed', () => {
    const piers = of('pier');
    expect(piers).toHaveLength(4);
    for (const p of piers) expect(p.y - p.sy).toBeCloseTo(heightAt(p.x) - 1);
  });

  it('puts no piers where the deck is already on the ground', () => {
    const [flat] = bridgeSpans(mapWith(road), () => 10);
    expect(bridgeLayout(flat, () => 10).filter((p) => p.piece === 'pier')).toHaveLength(0);
  });
});

describe('BridgeDecks', () => {
  const spans = bridgeSpans(mapWith(road, path), heightAt);

  it('gives the deck height on the bridge, for those arriving from the bank', () => {
    const decks = new BridgeDecks(spans.filter((s) => s.foot), 0.05);
    expect(decks.at(15, 20, 10)).toBeCloseTo(10.07);
  });

  it('leaves a path under the bridge on the ground', () => {
    const decks = new BridgeDecks(spans.filter((s) => !s.foot), 0.3);
    expect(decks.at(30, 0, 4)).toBeNull();
    expect(decks.at(30, 0, 10)).toBeCloseTo(10);
  });

  it('knows nothing beside the bridge', () => {
    const decks = new BridgeDecks(spans, 0.3);
    expect(decks.at(30, 40, 10)).toBeNull();
  });
});

describe('withRoadBridges', () => {
  it('puts buses on road bridge decks, and leaves the land everywhere else', () => {
    const terrain = { step: 2, heightAt: (x: number) => creek(x) } as unknown as Terrain;
    const ground = withRoadBridges(terrain, bridgeSpans(mapWith(road, path), heightAt));
    expect(ground.heightAt(30, 0)).toBeCloseTo(10);
    // Up to 12 m beyond the margin (5 m beside the deck) a route line eases down to the land, rather than dropping.
    expect(ground.heightAt(30, 13)).toBeCloseTo(8.5); // 3 m beyond: a quarter of the way down
    expect(ground.heightAt(30, 20)).toBeCloseTo(5); // also by a footbridge, which isn't for buses
    expect(ground.heightAt(30, 22.5)).toBe(4);
    expect(ground.heightAt(30, 50)).toBe(4);
    expect(ground.step).toBe(2);
  });
});

describe('the storybook bridge parts', () => {
  const pieces = buildBridgePieces();
  const bounds = (piece: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(piece.getAttribute('position') as THREE.BufferAttribute);

  it('builds every part, coloured, within a small budget of triangles', () => {
    for (const name of BRIDGE_PIECES) {
      const piece = pieces[name];
      expect(piece.getAttribute('color').count).toBe(piece.getAttribute('position').count);
      expect(piece.getAttribute('position').count / 3).toBeLessThan(250);
    }
  });

  it('sizes the parts as the layout stretches them', () => {
    for (const name of ['road_rail', 'foot_rail', 'walk_rail', 'road_deck', 'foot_deck', 'walk_deck'] as const) {
      const box = bounds(pieces[name]);
      expect(box.min.z).toBeCloseTo(0);
      expect(box.max.z).toBeCloseTo(3);
    }
    for (const name of ['road_rail', 'foot_rail', 'walk_rail'] as const) {
      const box = bounds(pieces[name]);
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.y).toBeCloseTo(1.1);
    }
    expect(bounds(pieces.road_rail).max.x).toBeLessThan(0.25);
    expect(bounds(pieces.foot_rail).max.x).toBeLessThan(0.06);
    // Decks are 1 m across with their top at 0, reaching as deep as the piers expect.
    for (const [name, depth] of [['road_deck', 0.95], ['foot_deck', 0.5], ['walk_deck', 0.7]] as const) {
      const box = bounds(pieces[name]);
      expect(box.max.x).toBeCloseTo(0.5);
      expect(box.max.y).toBeCloseTo(0);
      expect(box.min.y).toBeCloseTo(-depth);
    }
    // End blocks and piers hang 1 m down from 0 (stretched to the ground), 1 m across.
    for (const name of ['abutment', 'pier'] as const) {
      const box = bounds(pieces[name]);
      expect(box.min.y).toBeCloseTo(-1);
      expect(box.max.y).toBeLessThanOrEqual(0);
      expect(box.max.x).toBeCloseTo(0.5);
    }
    // A step's tread is at 0, 1 m across and 1 m along, hanging 1 m down (stretched to the ground).
    const step = bounds(pieces.step);
    expect([step.min.y, step.max.y, step.max.x, step.min.z, step.max.z].map((v) => +v.toFixed(3) + 0)).toEqual([-1, 0, 0.5, 0, 1]);
  });

  it('paints the light warm on top and cool underneath', () => {
    const colour = pieces.pier.getAttribute('color');
    const position = pieces.pier.getAttribute('position');
    let top = 0, bottom = 0;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > -0.01) top = Math.max(top, colour.getX(i) / colour.getZ(i));
      if (position.getY(i) < -0.99) bottom = Math.max(bottom, colour.getX(i) / colour.getZ(i));
    }
    expect(top).toBeGreaterThan(bottom);
  });

  it('builds every bridge into one mesh', () => {
    const piece = () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed().setAttribute('color', new THREE.Float32BufferAttribute(new Array(108).fill(1), 3));
    const pieces = Object.fromEntries(BRIDGE_PIECES.map((n) => [n, piece()])) as BridgePieces;
    const mesh = buildBridges(bridgeSpans(mapWith(road, path), heightAt), pieces, heightAt);
    expect(mesh.geometry.getAttribute('position').count).toBeGreaterThan(36 * 60);
  });
});
