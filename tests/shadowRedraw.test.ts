import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castersPrint, LONGEST_KEPT, ShadowRedraw, snapToTexels, type ShadowMoment } from '../src/shadowRedraw';
import { sunDirection } from '../src/sun';

const FRAME = 1 / 60;
const sunAt = (altitude: number, azimuth: number) => {
  const { x, y, z } = sunDirection(altitude, azimuth);
  return new THREE.Vector3(x, y, z);
};

function moment(changes: Partial<ShadowMoment> = {}): ShadowMoment {
  return {
    showing: true, driving: false, centre: new THREE.Vector3(1000, 50, 2000), viewDistance: 500, sun: sunAt(40, 180),
    eye: new THREE.Vector3(1000, 350, 2400), facing: new THREE.Vector3(0, -0.6, -0.8), bare: false, casters: 1, ...changes,
  };
}

/** Whether the shadows are drawn again a frame after they were drawn for `before`. */
function redrawn(now: Partial<ShadowMoment>, before: Partial<ShadowMoment> = {}): boolean {
  const redraw = new ShadowRedraw();
  redraw.due(FRAME, moment(before));
  return redraw.due(FRAME, moment(now));
}

describe('ShadowRedraw', () => {
  it('draws the first time, even unseen, then keeps the shadows while nothing changes', () => {
    for (const showing of [true, false]) {
      const redraw = new ShadowRedraw();
      expect(redraw.due(FRAME, moment({ showing }))).toBe(true);
      for (let i = 0; i < 60; i++) expect(redraw.due(FRAME, moment({ showing }))).toBe(false);
    }
  });

  it('never keeps them longer than the limit', () => {
    const redraw = new ShadowRedraw();
    let kept = 0, longest = 0, draws = 0;
    for (let i = 0; i < 600; i++) {
      kept += FRAME;
      if (redraw.due(FRAME, moment())) { longest = Math.max(longest, kept); kept = 0; draws++; }
    }
    expect(longest).toBeLessThanOrEqual(LONGEST_KEPT + 2 * FRAME);
    expect(draws).toBeLessThan(8);
  });

  it('draws every frame of the driving game', () => {
    const redraw = new ShadowRedraw();
    for (let i = 0; i < 10; i++) expect(redraw.due(FRAME, moment({ driving: true }))).toBe(true);
  });

  it('follows the middle of the view, sooner when close up', () => {
    const moved = (metres: number) => new THREE.Vector3(1000 + metres, 50, 2000);
    expect(redrawn({ centre: moved(5), viewDistance: 100 })).toBe(false);
    expect(redrawn({ centre: moved(10), viewDistance: 100 })).toBe(true);
    expect(redrawn({ centre: moved(10), viewDistance: 1000 })).toBe(false);
    expect(redrawn({ centre: moved(41), viewDistance: 1500 })).toBe(true);
  });

  it('notices a slow glide, measured from the last drawing and not the last frame', () => {
    const redraw = new ShadowRedraw(), now = moment();
    let draws = 0;
    // The same vector moving, as the map's own does.
    for (let i = 0; i < 100; i++) { now.centre.x += 1; if (redraw.due(0.001, now)) draws++; }
    expect(draws).toBe(1 + Math.floor(99 / 26));
  });

  it('draws again when the sun has moved or a caster has changed', () => {
    expect(redrawn({ sun: sunAt(40, 180.01) })).toBe(false);
    expect(redrawn({ sun: sunAt(40.1, 180) })).toBe(true);
    expect(redrawn({ casters: 2 })).toBe(true);
    expect(redrawn({ bare: true })).toBe(true);
  });

  it('counts the camera turning and moving only while the trees are bare', () => {
    const turned = { facing: new THREE.Vector3(0.2, -0.6, -0.77).normalize() };
    const moved = { eye: new THREE.Vector3(1000, 350, 2460) };
    for (const change of [turned, moved]) {
      expect(redrawn(change)).toBe(false);
      expect(redrawn({ ...change, bare: true }, { bare: true })).toBe(true);
    }
  });

  it('draws nothing at night, and again as soon as shadows show', () => {
    const redraw = new ShadowRedraw();
    redraw.due(FRAME, moment());
    for (let i = 0; i < 300; i++) expect(redraw.due(FRAME, moment({ showing: false, driving: true, casters: i }))).toBe(false);
    expect(redraw.due(FRAME, moment())).toBe(true);
  });
});

describe('castersPrint', () => {
  const mesh = (casts = true) => {
    const made = new THREE.Mesh(new THREE.BoxGeometry());
    made.castShadow = casts;
    return made;
  };

  it('changes when a caster comes, goes, moves or changes shape', () => {
    const scene = new THREE.Scene(), house: THREE.Mesh = mesh(), trees = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.Material(), 4);
    trees.castShadow = true;
    const prints = [castersPrint(scene)];
    const after = (change: () => void) => { change(); scene.updateMatrixWorld(); prints.push(castersPrint(scene)); };
    after(() => scene.add(house, trees));
    expect(castersPrint(scene)).toBe(prints.at(-1));
    after(() => { house.position.x = 0.1; });
    after(() => { house.rotation.y = 0.1; });
    after(() => { house.geometry = new THREE.SphereGeometry(); });
    after(() => { house.geometry.getAttribute('position').needsUpdate = true; });
    after(() => { trees.instanceMatrix.needsUpdate = true; }); // a tree knocked over
    after(() => { trees.count = 3; });
    after(() => { trees.castShadow = false; });
    after(() => { house.visible = false; });
    for (let i = 1; i < prints.length; i++) expect(prints[i], `change ${i}`).not.toBe(prints[i - 1]);
  });

  it('ignores what casts no shadow, what is hidden, and the trees listed afresh every frame', () => {
    const scene = new THREE.Scene(), hidden = new THREE.Group(), near = new THREE.Group();
    hidden.visible = false;
    hidden.add(mesh());
    near.name = 'trees-near';
    near.add(mesh());
    const before = castersPrint(scene);
    scene.add(mesh(false), hidden, near);
    expect(castersPrint(scene)).toBe(before);
  });
});

describe('snapToTexels', () => {
  it('keeps every dot of the shadow map in the same place on the ground, whatever the middle', () => {
    const reach = 420, dots = 4096, texel = (2 * reach) / dots;
    for (const sun of [sunAt(20, 170), sunAt(66, 200), sunAt(5, 120)]) {
      const light = new THREE.DirectionalLight();
      Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 50, far: 4000 });
      light.shadow.camera.updateProjectionMatrix();
      /** Where on the map three.js puts a fixed spot in town, in dots. */
      const dotOf = (middle: THREE.Vector3) => {
        const snapped = snapToTexels(middle, sun, texel);
        expect(snapped.distanceTo(middle)).toBeLessThan(texel);
        light.target.position.copy(snapped);
        light.position.copy(snapped).addScaledVector(sun, 1500);
        light.updateMatrixWorld();
        light.target.updateMatrixWorld();
        light.shadow.updateMatrices(light);
        return new THREE.Vector3(1010, 60, 2020).applyMatrix4(light.shadow.matrix).multiplyScalar(dots);
      };
      const a = dotOf(new THREE.Vector3(1000, 50, 2000)), b = dotOf(new THREE.Vector3(1023.4, 57.1, 1990.3));
      expect(a.distanceTo(b)).toBeGreaterThan(10);
      for (const moved of [a.x - b.x, a.y - b.y]) expect(Math.abs(moved - Math.round(moved))).toBeLessThan(0.01);
    }
  });
});
