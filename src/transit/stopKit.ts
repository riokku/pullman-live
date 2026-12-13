import * as THREE from 'three';
import { box, paintedLight } from '../vehicleKit';

/**
 * The stop sign in two parts, its panel (painted by the map: blue, or amber when a service alert
 * names the stop) and the rest (pole and the white bus on the panel), and the shelter. All face
 * south (+z).
 */
export interface StopShapes {
  panel: THREE.BufferGeometry;
  sign: THREE.BufferGeometry;
  shelter: THREE.BufferGeometry;
}

/**
 * The storybook bus stop (decision 0030), built in code: a sign on a pole, and a shelter for the
 * busiest stops. The same size and facing as before (south, +z): the sign's panel about 2.5 to
 * 3.5 m up, the shelter 3.9 m wide and 2.5 m tall, open to the road in front.
 */
export function buildStopShapes(): StopShapes {
  return { panel: signPanel(), sign: signRest(), shelter: shelter() };
}

const POLE = '#4e5560';
const WHITE = '#f6f2e8';
const TYRE = '#2a2d33';
const WINDOW = '#9fc3d6';
const FRAME = '#3f5a6e';
const GLASS = '#bcd6e2';
const ROOF = '#efe6d2';
const TRANSIT_BLUE = '#2f6fd6';
const BENCH = ['#b07c4e', '#9c6c42'];
const KERB = '#c9c2b4';

/** How tall the stop is, for its painted light. */
const SIGN_TALL = 3.6;
const SHELTER_TALL = 2.6;

/** The sign's panel (painted by the map, so no colours of its own): a chunky square with round corners. */
function signPanel(): THREE.BufferGeometry {
  const panel = roundedPanel(0.96, 0.96, 0.18, 0.07).translate(0, 2.98, 0.07);
  panel.deleteAttribute('uv');
  panel.deleteAttribute('normal');
  const flat = panel.index ? panel.toNonIndexed() : panel;
  flat.computeVertexNormals();
  return flat;
}

/** The rest of the sign: a pole with a round cap, and a white bus on the panel's face. */
function signRest(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.055, 0.065, 3.45, 6).translate(0, 1.725, 0), POLE);
  part.add(new THREE.IcosahedronGeometry(0.08, 0).translate(0, 3.48, 0), POLE);
  // A little foot where it meets the ground.
  part.add(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 6).translate(0, 0.05, 0), POLE);
  // The bus: a round-cornered white body with a strip of windows and two wheels.
  const face = 0.115;
  part.add(roundedPanel(0.56, 0.32, 0.08, 0.02, 1).translate(0, 3.0, face), WHITE);
  part.add(box(0.44, 0.1, 0.02, 0, 3.04, face + 0.015), WINDOW);
  for (const x of [-0.16, 0.16]) part.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 6).rotateX(Math.PI / 2).translate(x, 2.84, face + 0.015), TYRE);
  return part.finish(SIGN_TALL);
}

/**
 * A shelter: a curved cream roof with a blue band along its front, on four dark posts, with glass
 * at the back and both ends, a wooden bench along the back, and a blue map panel at one end.
 */
function shelter(): THREE.BufferGeometry {
  const part = new Part();
  const half = 1.9;
  // A low step it stands on.
  part.add(box(3.9, 0.08, 1.7, 0, 0, -0.05), KERB);
  // Four chunky posts.
  for (const x of [-half + 0.07, half - 0.07]) {
    for (const z of [-0.75, 0.55]) part.add(box(0.12, 2.32, 0.12, x, 0.08, z), FRAME);
  }
  // The roof: a gentle arch, thick and rounded, overhanging in front, with a blue band under its front edge.
  part.add(archedRoof(3.9, -0.85, 1.1, 2.36, 0.16, 0.1), ROOF);
  part.add(box(3.8, 0.12, 0.05, 0, 2.3, 1.02), TRANSIT_BLUE);
  // Glass at the back and at each end (front half open), in frames.
  part.add(box(3.66, 1.7, 0.04, 0, 0.5, -0.75), GLASS);
  for (const x of [-half + 0.07, half - 0.07]) part.add(box(0.04, 1.7, 0.9, x, 0.5, -0.33), GLASS);
  part.add(box(3.66, 0.08, 0.08, 0, 2.2, -0.75), FRAME);
  part.add(box(3.66, 0.08, 0.08, 0, 0.44, -0.75), FRAME);
  for (const x of [-0.6, 0.6]) part.add(box(0.06, 1.7, 0.07, x, 0.5, -0.75), FRAME);
  // The bench: slats on two legs, along the back.
  for (const [k, z] of [-0.62, -0.48, -0.34].entries()) part.add(box(2.2, 0.05, 0.12, -0.35, 0.5, z), BENCH[k % 2]);
  for (const x of [-1.3, 0.6]) part.add(box(0.08, 0.42, 0.36, x, 0.08, -0.48), FRAME);
  // The route map, framed, at the open end.
  part.add(box(0.5, 0.9, 0.03, 1.3, 0.95, -0.71), TRANSIT_BLUE);
  part.add(box(0.36, 0.7, 0.01, 1.3, 1.05, -0.69), WHITE);
  return part.finish(SHELTER_TALL);
}

/** A flat panel `w` wide and `h` tall with round corners (radius `r`), `depth` thick, centred and facing +z. */
function roundedPanel(w: number, h: number, r: number, depth: number, segments = 3): THREE.BufferGeometry {
  const a = w / 2, b = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-a + r, -b);
  shape.lineTo(a - r, -b);
  shape.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(a, b - r);
  shape.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-a + r, b);
  shape.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-a, -b + r);
  shape.absarc(-a + r, -b + r, r, Math.PI, (3 * Math.PI) / 2, false);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segments }).translate(0, 0, -depth / 2);
}

/** A roof `width` across (x), from `z0` (back) to `z1` (front), its eaves at `y`, arching `rise` up in the middle, `thick` thick. */
function archedRoof(width: number, z0: number, z1: number, y: number, rise: number, thick: number): THREE.BufferGeometry {
  const steps = 8;
  const shape = new THREE.Shape();
  const at = (t: number, up: number) => new THREE.Vector2(z0 + (z1 - z0) * t, y + up + rise * Math.sin(Math.PI * t));
  shape.moveTo(at(0, 0).x, at(0, 0).y);
  for (let i = 1; i <= steps; i++) shape.lineTo(at(i / steps, 0).x, at(i / steps, 0).y);
  for (let i = steps; i >= 0; i--) shape.lineTo(at(i / steps, thick).x, at(i / steps, thick).y);
  // Drawn along z and up, then pushed out across x, centred.
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
}

/** A model's shapes, each in one colour, gathered into one geometry with the painted light. */
class Part {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly light = new THREE.Color();

  add(geometry: THREE.BufferGeometry, colour: string): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    const c = new THREE.Color(colour);
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.colours.push(c.r, c.g, c.b);
    }
  }

  finish(tall: number): THREE.BufferGeometry {
    const colour = this.colours.map((v, i) => v * paintedLight(this.positions[i - (i % 3) + 1], tall, this.light).toArray()[i % 3]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}
