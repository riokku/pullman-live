import * as THREE from 'three';

/**
 * Decides when the sun's shadows have to be drawn again (decision 0192). Drawing them is the most expensive
 * part of a picture, and most of the time nothing in them has changed, so the last ones are kept.
 */

/** Shadows are never kept longer than this (seconds), whatever happens: a change nobody noticed shows by then. */
export const LONGEST_KEPT = 2;
/** How far the middle of the view moves before the shadows follow it, as a share of the camera's distance... */
const FOLLOW_SHARE = 0.05;
/** ...but at least and at most this far (m). The most must stay well inside the shadows' spare edge (`sunShadows.ts`). */
const FOLLOW_LEAST = 8;
export const FOLLOW_MOST = 40;
/** How far the sun moves across the sky (radians): about 0.02 degrees, five seconds of real time. */
const SUN_MOVE = 0.00035;
/** Bare trees cast their branches' shadows only in and near the view, so in winter the camera's own moves count: this far (m)... */
const EYE_MOVE = 50;
/** ...or this much of a turn (radians), about 6 degrees. Both stay inside the 250 m kept beyond the view (`treeDetail.ts`). */
const EYE_TURN = 0.105;

/** Everything about this moment that shows in the shadows. */
export interface ShadowMoment {
  /** Whether any real shadows show at all: not at night or from far off. */
  showing: boolean;
  /** Whether the driving game is on. */
  driving: boolean;
  /** The middle of the view, and how far the camera is from it (m). */
  centre: THREE.Vector3;
  viewDistance: number;
  /** Points at the sun. */
  sun: THREE.Vector3;
  /** Where the camera is and which way it looks. */
  eye: THREE.Vector3;
  facing: THREE.Vector3;
  /** Whether the leafy trees are bare. */
  bare: boolean;
  /** Changes whenever something that casts a shadow does (`castersPrint`). */
  casters: number;
}

export class ShadowRedraw {
  /** The moment the kept shadows show, or null if they can't be used any more. */
  private drawn: ShadowMoment | null = null;
  private everDrawn = false;
  private age = 0;

  /** The kept shadows are gone (say, their map has changed size): draw them next time whatever. */
  reset(): void {
    this.drawn = null;
    this.everDrawn = false;
  }

  /** Call once a frame. True if the shadows must be drawn in this one; it then takes them as drawn. */
  due(dt: number, now: ShadowMoment): boolean {
    this.age += dt;
    // Unseen shadows aren't drawn (but the graphics card needs a first map to look at), and are out of date once seen again.
    if (!now.showing && this.everDrawn) {
      this.drawn = null;
      return false;
    }
    if (this.drawn && !now.driving && this.age < LONGEST_KEPT && !changed(this.drawn, now)) return false;
    this.drawn = { ...now, centre: now.centre.clone(), sun: now.sun.clone(), eye: now.eye.clone(), facing: now.facing.clone() };
    this.everDrawn = true;
    this.age = 0;
    return true;
  }
}

function changed(drawn: ShadowMoment, now: ShadowMoment): boolean {
  const follow = THREE.MathUtils.clamp(now.viewDistance * FOLLOW_SHARE, FOLLOW_LEAST, FOLLOW_MOST);
  return now.casters !== drawn.casters
    || now.bare !== drawn.bare
    || now.centre.distanceTo(drawn.centre) > follow
    || now.sun.distanceTo(drawn.sun) > SUN_MOVE
    || (now.bare && (now.eye.distanceTo(drawn.eye) > EYE_MOVE || now.facing.distanceTo(drawn.facing) > EYE_TURN));
}

/**
 * A number that changes whenever something casting a shadow comes, goes, moves or changes shape: blocks and models
 * arriving, the seasons, far shapes swapping, trees knocked over. (Not recolouring, which shadows don't show.)
 */
export function castersPrint(scene: THREE.Object3D): number {
  let print = 0;
  const mix = (n: number) => { print = Math.imul(print ^ n, 16777619) + 1 | 0; };
  const look = (object: THREE.Object3D) => {
    // The detailed trees near the camera are listed afresh every frame: `EYE_MOVE` and `EYE_TURN` are for them.
    if (!object.visible || object.name === 'trees-near') return;
    if (object.castShadow && object instanceof THREE.Mesh) {
      const geometry = object.geometry as THREE.BufferGeometry;
      mix(object.id);
      mix(geometry.id);
      mix((geometry.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0);
      // To the millimetre, and as finely for turning.
      const m = object.matrixWorld.elements;
      for (const k of [0, 2, 5, 8, 12, 13, 14]) mix(Math.round(m[k] * 1000));
      if (object instanceof THREE.InstancedMesh) {
        mix(object.count);
        mix(object.instanceMatrix.version);
      }
    }
    for (const child of object.children) look(child);
  };
  look(scene);
  return print;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * The spot nearest `target` where the shadow map's dots (`texel` metres apart, seen from the sun) land exactly where
 * they'd land for any other such spot. So shadows drawn again round a new middle have the same edges as before.
 */
export function snapToTexels(target: THREE.Vector3, sun: THREE.Vector3, texel: number): THREE.Vector3 {
  // The map's own across and up, as three.js turns the sun's camera.
  const across = new THREE.Vector3().crossVectors(UP, sun).normalize();
  const up = new THREE.Vector3().crossVectors(sun, across).normalize();
  const off = (axis: THREE.Vector3) => {
    const along = target.dot(axis);
    return Math.round(along / texel) * texel - along;
  };
  const a = off(across), u = off(up);
  return target.clone().addScaledVector(across, a).addScaledVector(up, u);
}
