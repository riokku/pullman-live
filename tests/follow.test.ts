import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { BusFollower } from '../src/follow';

function setUp() {
  // Only the parts of MapControls the follower touches.
  const controls = { target: new THREE.Vector3(), zoomToCursor: true } as unknown as MapControls;
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 200, 200);
  const onMap = new Set<THREE.Object3D>();
  const follower = new BusFollower(controls, camera, (object) => onMap.has(object));
  const changes: [THREE.Object3D | null, boolean | undefined][] = [];
  follower.onChange = (object, busGone) => changes.push([object, busGone]);
  const bus = new THREE.Object3D();
  onMap.add(bus);
  follower.start(bus);
  return { follower, onMap, bus, changes };
}

describe('BusFollower', () => {
  it('says the bus is gone when it leaves the map (its run ended)', () => {
    const { follower, onMap, bus, changes } = setUp();
    onMap.delete(bus);
    follower.beforeControls(0.1);
    expect(follower.following).toBeNull();
    expect(changes.at(-1)).toEqual([null, true]);
  });

  it('does not say the bus is gone when it is only hidden by a route filter', () => {
    const { follower, bus, changes } = setUp();
    bus.visible = false;
    follower.beforeControls(0.1);
    expect(follower.following).toBeNull();
    expect(changes.at(-1)).toEqual([null, false]);
  });

  it('does not say the bus is gone when the person stops following', () => {
    const { follower, changes } = setUp();
    follower.stop();
    expect(changes.at(-1)).toEqual([null, false]);
  });
});
