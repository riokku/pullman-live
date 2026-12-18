import * as THREE from 'three';
import { PIECE_LENGTH, type BridgePieces } from './bridges';
import { box, paintedLight } from './vehicleKit';

/**
 * The storybook bridge parts (decision 0029), built in code. `bridgeLayout` repeats and stretches
 * them along every bridge, so each keeps the size the layout expects:
 *
 * - railings and decks run 3 m along +z from the origin;
 * - a railing stands on y = 0, about 1.1 m tall, centred across x;
 * - a deck's top is at y = 0, 1 m across (stretched to the bridge's width) and reaching down;
 * - an end block and a pier hang down from y = 0 by 1 m (stretched to reach the ground), 1 m across;
 * - a step's tread is at y = 0, 1 m across and 1 m along +z, hanging down 1 m (stretched to the ground).
 *
 * Each corner carries its colour with the painted light (warm on top, cool underneath).
 */
export function buildBridgePieces(): BridgePieces {
  return {
    road_rail: roadRail(),
    foot_rail: footRail(),
    road_deck: roadDeck(),
    foot_deck: footDeck(),
    abutment: abutment(),
    pier: pier(),
    walk_rail: walkRail(),
    walk_deck: walkDeck(),
    step: step(),
  };
}

const CONCRETE = '#ddd2bd';
const CONCRETE_CAP = '#efe6d2';
const CONCRETE_SHADOW = '#8f8a84';
const STONE = ['#c4b296', '#b5a284', '#cdbd9f'];
const GREEN_STEEL = '#3f6e57';
const PLANKS = ['#b07c4e', '#9c6c42'];
const BEAM = '#4e5560';
const SLATE_STEEL = '#5a6470';
const WALK = '#cfc6b4';
const WALK_JOINT = '#b3aa98';

/** Along the length of a 3 m part, where its posts stand: two, evenly, so joins never double up. */
const POSTS = [PIECE_LENGTH / 4, (PIECE_LENGTH * 3) / 4];

/** A road bridge's parapet: a chunky cream wall with a rounded cap and a post standing proud of it. */
function roadRail(): THREE.BufferGeometry {
  const part = new Part();
  const mid = PIECE_LENGTH / 2;
  part.add(box(0.3, 0.78, PIECE_LENGTH, 0, 0, mid), CONCRETE);
  part.add(box(0.38, 0.1, PIECE_LENGTH, 0, 0.78, mid), CONCRETE_CAP);
  part.add(box(0.28, 0.06, PIECE_LENGTH, 0, 0.88, mid), CONCRETE_CAP);
  // One post a part (about every 3 m), a little wider than the wall, with its own cap.
  part.add(box(0.38, 1.0, 0.36, 0, 0, mid), CONCRETE);
  part.add(box(0.44, 0.1, 0.42, 0, 1.0, mid), CONCRETE_CAP);
  return part.finish(0, 1.1);
}

/** A footbridge's railing: chunky green posts with a handrail and a middle rail. */
function footRail(): THREE.BufferGeometry {
  const part = new Part();
  const mid = PIECE_LENGTH / 2;
  for (const z of POSTS) part.add(box(0.09, 1.02, 0.09, 0, 0, z), GREEN_STEEL);
  part.add(box(0.1, 0.08, PIECE_LENGTH, 0, 1.02, mid), GREEN_STEEL);
  part.add(box(0.05, 0.05, PIECE_LENGTH, 0, 0.5, mid), GREEN_STEEL);
  part.add(box(0.06, 0.1, PIECE_LENGTH, 0, 0.02, mid), GREEN_STEEL);
  return part.finish(0, 1.1);
}

/** A road bridge's deck: a cream slab over a deep band of shadow, where the beams are. */
function roadDeck(): THREE.BufferGeometry {
  const part = new Part();
  const mid = PIECE_LENGTH / 2;
  part.add(box(1, 0.36, PIECE_LENGTH, 0, -0.36, mid), CONCRETE);
  part.add(box(0.86, 0.59, PIECE_LENGTH, 0, -0.95, mid), CONCRETE_SHADOW);
  return part.finish(-0.95, 0);
}

/** A footbridge's deck: planks across, with dark gaps between, on two steel beams. */
function footDeck(): THREE.BufferGeometry {
  const part = new Part();
  const planks = 11;
  const each = PIECE_LENGTH / planks;
  for (let k = 0; k < planks; k++) part.add(box(1, 0.08, each - 0.03, 0, -0.08, each * (k + 0.5)), PLANKS[k % 2]);
  part.add(box(0.9, 0.04, PIECE_LENGTH, 0, -0.12, PIECE_LENGTH / 2), BEAM);
  for (const side of [-1, 1]) part.add(box(0.14, 0.38, PIECE_LENGTH, side * 0.36, -0.5, PIECE_LENGTH / 2), BEAM);
  return part.finish(-0.5, 0);
}

/**
 * A campus overpass's railing (decision 0128): a low concrete kerb carrying slate steel pickets
 * under a handrail, the look of WSU's walkways over its streets.
 */
function walkRail(): THREE.BufferGeometry {
  const part = new Part();
  const mid = PIECE_LENGTH / 2;
  part.add(box(0.26, 0.24, PIECE_LENGTH, 0, 0, mid), CONCRETE);
  part.add(box(0.3, 0.04, PIECE_LENGTH, 0, 0.24, mid), CONCRETE_CAP);
  for (const z of POSTS) part.add(box(0.08, 0.82, 0.08, 0, 0.28, z), SLATE_STEEL);
  const pickets = 8;
  for (let k = 0; k < pickets; k++) part.add(box(0.03, 0.74, 0.03, 0, 0.28, (PIECE_LENGTH * (k + 0.5)) / pickets), SLATE_STEEL);
  part.add(box(0.1, 0.07, PIECE_LENGTH, 0, 1.03, mid), SLATE_STEEL);
  part.add(box(0.05, 0.04, PIECE_LENGTH, 0, 0.3, mid), SLATE_STEEL);
  return part.finish(0, 1.1);
}

/** A campus overpass's deck: a pale concrete walk, scored across, on a slim girder in shadow. */
function walkDeck(): THREE.BufferGeometry {
  const part = new Part();
  const mid = PIECE_LENGTH / 2;
  part.add(box(1, 0.24, PIECE_LENGTH, 0, -0.24, mid), WALK);
  part.add(box(1.002, 0.02, 0.05, 0, -0.02, 0.025), WALK_JOINT);
  part.add(box(0.8, 0.46, PIECE_LENGTH, 0, -0.7, mid), CONCRETE_SHADOW);
  return part.finish(-0.7, 0);
}

/** One step of an overpass's stairs: a solid concrete block with a lighter tread on top. */
function step(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(1, 0.94, 1, 0, -1, 0.5), CONCRETE);
  part.add(box(1, 0.06, 1, 0, -0.06, 0.5), WALK);
  return part.finish(-1, 0);
}

/** The block under each end of a bridge: courses of stone, each set a little in or out, under a cap. */
function abutment(): THREE.BufferGeometry {
  const part = new Part();
  const courses = 4;
  const each = 0.87 / courses;
  for (let k = 0; k < courses; k++) {
    const step = k % 2 ? 0.02 : -0.02;
    part.add(box(1 - Math.abs(step), each, 1.56, 0, -1 + each * k, -0.2 + step), STONE[k % STONE.length]);
  }
  part.add(box(1, 0.08, 1.6, 0, -0.13, -0.2), CONCRETE_CAP);
  return part.finish(-1, -0.05);
}

/** A pier: an eight-sided column, narrowing as it rises, on a foot and under a wide cap. */
function pier(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.36, 0.42, 0.86, 8).scale(1, 1, 0.6).translate(0, -0.52, 0), CONCRETE);
  part.add(box(0.96, 0.06, 0.56, 0, -1, 0), CONCRETE_SHADOW);
  part.add(box(1, 0.08, 0.6, 0, -0.08, 0), CONCRETE_CAP);
  return part.finish(-1, 0);
}

/** A part's shapes, each in one colour, gathered into one geometry. */
class Part {
  private readonly positions: number[] = [];
  private readonly colours: THREE.Color[] = [];

  add(geometry: THREE.BufferGeometry, colour: string): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    const c = new THREE.Color(colour);
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.colours.push(c);
    }
  }

  /** The part as one geometry, lit warm at `top` and cool at `bottom`. */
  finish(bottom: number, top: number): THREE.BufferGeometry {
    const light = new THREE.Color();
    const colour: number[] = [];
    this.colours.forEach((c, i) => {
      paintedLight(this.positions[i * 3 + 1] - bottom, top - bottom, light);
      colour.push(c.r * light.r, c.g * light.g, c.b * light.b);
    });
    const piece = new THREE.BufferGeometry();
    piece.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    piece.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    return piece;
  }
}
