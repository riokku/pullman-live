import * as THREE from 'three';
import { box, paintedLight } from '../vehicleKit';
import { binShape } from '../litterBins';
import { PANEL_LENGTH, type PropKind } from './smashables';

/**
 * The street things to knock over in drive mode, in the storybook style (decision 0031), built in
 * code. Each is life-size, standing on its base at the origin and facing +z (towards the road, for
 * mailboxes and bins); a fence panel runs along z. A bin's body and lid are pale, so each bin's own
 * colour (set by `Scenery`) shows through. The painted light (warm on top, cool underneath) is in
 * the vertex colours.
 */
export function buildStreetThing(kind: PropKind): THREE.BufferGeometry {
  return BUILDERS[kind]();
}

// Downtown's litter bins are the same model on the map and in drive mode (see `litterBins.ts`).
const BUILDERS: Record<PropKind, () => THREE.BufferGeometry> = { fence, mailbox, bin, sign, cone, litterBin: () => binShape() };

const PICKET_WHITE = '#f4efe3';
const WOOD = '#8a5d3b';
const MAILBOX = '#3d4f66';
const FLAG = '#d8402f';
const BIN_BODY = '#ffffff';
const BIN_LID = '#c8c8c8';
const RUBBER = '#26292e';
const HUB = '#8e949b';
const POLE = '#9aa1a8';
const SIGN_GREEN = '#2e7d4f';
const CONE_ORANGE = '#ff6a1a';

/** A white picket fence panel, 2.4 m long and about 1 m tall: chunky pickets, a little uneven, on two rails between posts. */
function fence(): THREE.BufferGeometry {
  const part = new Part();
  const half = PANEL_LENGTH / 2;
  for (const y of [0.28, 0.7]) part.add(box(0.05, 0.09, PANEL_LENGTH, -0.02, y, 0), PICKET_WHITE);
  // Posts at each end, a little taller, with a flat cap.
  for (const z of [-half + 0.06, half - 0.06]) {
    part.add(box(0.1, 1.06, 0.1, 0, 0, z), PICKET_WHITE);
    part.add(box(0.13, 0.04, 0.13, 0, 1.06, z), PICKET_WHITE);
  }
  const pickets = 7;
  for (let i = 0; i < pickets; i++) {
    const z = -half + 0.32 + (i * (PANEL_LENGTH - 0.64)) / (pickets - 1);
    // Each picket a touch taller or shorter, and leaning a hair, like a hand-built fence.
    const tall = 0.86 + 0.04 * Math.sin(i * 2.3);
    const lean = 0.03 * Math.sin(i * 1.7 + 1);
    part.add(box(0.035, tall, 0.11, 0.035, 0, 0).rotateX(lean).translate(0, 0, z), PICKET_WHITE);
    part.add(new THREE.ConeGeometry(0.078, 0.13, 4, 1).rotateY(Math.PI / 4).scale(0.45, 1, 1).translate(0.035, tall + 0.065, 0).rotateX(lean).translate(0, 0, z), PICKET_WHITE);
  }
  return part.finish(1.1);
}

/** A rural mailbox: a round-topped box on a chunky wooden post, with a red flag. About 1.2 m tall. */
function mailbox(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.12, 0.98, 0.12, 0, 0, -0.08), WOOD);
  part.add(box(0.24, 0.05, 0.56, 0, 0.96, 0), WOOD);
  // The box: straight sides under a half-round roof, its door at the front.
  part.add(box(0.32, 0.14, 0.56, 0, 1.01, 0), MAILBOX);
  part.add(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 8, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 1.15, 0), MAILBOX);
  // Its door, a shade darker, with a pale latch.
  part.add(box(0.26, 0.24, 0.02, 0, 1.03, 0.285), shade(MAILBOX, 0.8));
  part.add(box(0.06, 0.035, 0.03, 0, 1.2, 0.3), '#d9d2c3');
  // The flag, up, on the side.
  part.add(box(0.025, 0.28, 0.045, 0.175, 1.04, -0.14), FLAG);
  part.add(box(0.025, 0.1, 0.15, 0.175, 1.22, -0.07), FLAG);
  return part.finish(1.3);
}

/** A wheelie bin: a body widening to the top, a lid that overhangs it, a handle at the back and two wheels. About 1.05 m tall. */
function bin(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.44, 0.38, 0.86, 4).rotateY(Math.PI / 4).scale(1, 1, 1.05).translate(0, 0.49, 0), BIN_BODY);
  // A rim round the top, and the lid over it.
  part.add(box(0.64, 0.05, 0.68, 0, 0.9, 0), BIN_BODY);
  part.add(box(0.68, 0.07, 0.74, 0, 0.95, 0.02), BIN_LID);
  part.add(box(0.52, 0.03, 0.54, 0, 1.02, 0.02), BIN_LID);
  // The handle across the back.
  part.add(box(0.5, 0.05, 0.06, 0, 0.88, -0.38), BIN_LID);
  // Wheels at the back on an axle.
  for (const x of [-0.27, 0.27]) {
    part.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 8).rotateZ(Math.PI / 2).translate(x, 0.1, -0.29), RUBBER);
    part.add(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6).rotateZ(Math.PI / 2).translate(x, 0.1, -0.29), HUB);
  }
  return part.finish(1.1);
}

/** A street-name sign: a pole with a round cap and two green blades at right angles, each with a pale line of lettering. About 2.8 m tall. */
function sign(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.055, 0.065, 2.75, 6).translate(0, 1.375, 0), POLE);
  part.add(new THREE.IcosahedronGeometry(0.07, 0).translate(0, 2.8, 0), POLE);
  // Along z, then across x, a little higher; the lettering stands proud on both faces.
  part.add(box(0.04, 0.24, 0.98, 0, 2.3, 0), SIGN_GREEN);
  for (const x of [-0.022, 0.022]) part.add(box(0.008, 0.07, 0.7, x, 2.385, 0.02), '#f4f1ea');
  part.add(box(0.98, 0.24, 0.04, 0, 2.56, 0), SIGN_GREEN);
  for (const z of [-0.022, 0.022]) part.add(box(0.7, 0.07, 0.008, -0.03, 2.645, z), '#f4f1ea');
  return part.finish(2.9);
}

/** A traffic cone: a square foot with soft corners, a fat cone and two white bands. About 0.72 m tall. */
function cone(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.44, 0.05, 0.44, 0, 0, 0), CONE_ORANGE);
  part.add(box(0.36, 0.03, 0.36, 0, 0.05, 0), CONE_ORANGE);
  part.add(new THREE.CylinderGeometry(0.035, 0.18, 0.64, 8).translate(0, 0.4, 0), CONE_ORANGE);
  part.add(new THREE.CylinderGeometry(0.116, 0.137, 0.1, 8).translate(0, 0.39, 0), '#f6f3ec');
  part.add(new THREE.CylinderGeometry(0.075, 0.093, 0.07, 8).translate(0, 0.56, 0), '#f6f3ec');
  return part.finish(0.75);
}

function shade(hex: string, by: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(by).getHexString()}`;
}

/** A thing's shapes, each in one colour, gathered into one geometry with the painted light. */
export class Part {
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

  finish(tall: number): THREE.BufferGeometry {
    const light = new THREE.Color();
    const colour: number[] = [];
    this.colours.forEach((c, i) => {
      paintedLight(this.positions[i * 3 + 1], tall, light);
      colour.push(c.r * light.r, c.g * light.g, c.b * light.b);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}
