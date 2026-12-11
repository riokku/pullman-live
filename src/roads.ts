import * as THREE from 'three';
import type { MapData } from './data';
import { PALETTE } from './palette';
import { RibbonBuilder } from './ribbons';
import type { Terrain } from './terrain';

/** Streets as dark strips on the ground, with a yellow centre line on the big ones. */
export function buildRoads(map: MapData, terrain: Terrain): THREE.Object3D {
  const asphalt = new RibbonBuilder(terrain);
  const markings = new RibbonBuilder(terrain);
  const colours = {
    major: new THREE.Color(PALETTE.roadMajor),
    minor: new THREE.Color(PALETTE.roadMinor),
    service: new THREE.Color(PALETTE.roadService),
  };
  const line = new THREE.Color(PALETTE.roadLine);
  // Draw smaller roads first so big roads sit on top where they meet.
  const order = { service: 0, minor: 1, major: 2, path: -1 };
  const roads = map.roads.filter((r) => r.k !== 'path').sort((a, b) => order[a.k] - order[b.k]);
  for (const road of roads) {
    const lift = 0.25 + order[road.k] * 0.04;
    asphalt.add(road.p, road.w, colours[road.k as keyof typeof colours], lift, road.b === 1);
    if (road.k === 'major' && road.w >= 9) markings.add(road.p, 0.35, line, lift + 0.03, road.b === 1);
  }
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const group = new THREE.Group();
  group.name = 'roads';
  const surface = asphalt.build(material);
  // Drive mode's wheels roll on this (see `drive/roadTops.ts`).
  surface.name = 'asphalt';
  group.add(surface, markings.build(material));
  return group;
}
