import * as THREE from 'three';
import { patchShader } from './shaderPatch';

/** Edges shorter than this (metres) are detail, like window frames, and don't glow. */
const SHORTEST_EDGE = 2.2;
/** Most edges that glow on one building, longest first. */
const MOST_EDGES = 260;
/** Of edges running side by side closer than this (metres), like steps or the sides of a pilaster, only the longest glows. */
const APART = 2;
/** Only edges where the walls or roofs turn at least this much (degrees). */
const TURN = 35;

/**
 * The lines of a building worth lighting up: its corners, eaves and ridges, longest first.
 * Takes its triangles' corners (x, y, z each) and gives two points per edge.
 */
export function glowingEdges(triangles: Float32Array): Float32Array {
  const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(triangles, 3));
  const edges = new THREE.EdgesGeometry(shape, TURN).getAttribute('position').array;
  const lengths: { at: number; length: number }[] = [];
  for (let at = 0; at < edges.length; at += 6) {
    const length = Math.hypot(edges[at + 3] - edges[at], edges[at + 4] - edges[at + 1], edges[at + 5] - edges[at + 2]);
    if (length >= SHORTEST_EDGE) lengths.push({ at, length });
  }
  lengths.sort((a, b) => b.length - a.length);
  const kept: Edge[] = [];
  for (const { at, length } of lengths) {
    if (kept.length === MOST_EDGES) break;
    const from = new THREE.Vector3().fromArray(edges, at), to = new THREE.Vector3().fromArray(edges, at + 3);
    const edge = { from, to, along: to.clone().sub(from).divideScalar(length), length };
    if (!kept.some((longer) => runsBeside(edge, longer))) kept.push(edge);
  }
  return new Float32Array(kept.flatMap(({ from, to }) => [...from, ...to]));
}

interface Edge { from: THREE.Vector3; to: THREE.Vector3; along: THREE.Vector3; length: number }

/** Whether an edge runs the same way as a longer one, right next to it. */
function runsBeside(edge: Edge, longer: Edge): boolean {
  if (Math.abs(edge.along.dot(longer.along)) < 0.95) return false;
  const middle = edge.from.clone().add(edge.to).multiplyScalar(0.5).sub(longer.from);
  const reach = middle.dot(longer.along);
  return reach >= 0 && reach <= longer.length && middle.addScaledVector(longer.along, -reach).length() < APART;
}

/** The lantern light on a tapped building: its edges glow, and a warm wash rises from the ground. */
export class BuildingGlow extends THREE.Group {
  private readonly ground = { value: 0 };
  private readonly height = { value: 1 };
  private readonly wash: THREE.Mesh;
  private readonly edges: THREE.Mesh;

  constructor() {
    super();
    this.name = 'building-glow';
    this.visible = false;
    this.wash = new THREE.Mesh(new THREE.BufferGeometry(), washMaterial(this.ground, this.height));
    const lines = edgeMaterial();
    this.edges = new THREE.Mesh(new THREE.BufferGeometry(), lines);
    this.edges.renderOrder = 1;
    const size = new THREE.Vector2();
    this.edges.onBeforeRender = (renderer) => { lines.uniforms.uPixel.value = 2 / renderer.getSize(size).y; };
    this.add(this.wash, this.edges);
  }

  /** Lights a building, given its triangles' corners (x, y, z each). */
  light(triangles: Float32Array): void {
    this.wash.geometry.dispose();
    this.edges.geometry.dispose();
    this.wash.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(triangles, 3));
    this.wash.geometry.computeBoundingBox();
    const { min, max } = this.wash.geometry.boundingBox!;
    this.ground.value = min.y;
    this.height.value = Math.max(max.y - min.y, 1);
    this.edges.geometry = edgeStrips(glowingEdges(triangles));
    this.visible = true;
  }
}

/** A thin film of lantern light, strongest at the foot of the walls, so the building's own painting shows through. */
function washMaterial(ground: { value: number }, height: { value: number }): THREE.Material {
  const material = new THREE.MeshBasicMaterial({ color: '#ffb03c', transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false });
  patchShader(material, 'lantern-wash', (shader) => {
    shader.uniforms.uGround = ground;
    shader.uniforms.uHeight = height;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uGround;\nuniform float uHeight;\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = (position.y - uGround) / uHeight;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat low = 1.0 - clamp(vUp, 0.0, 1.0);\ndiffuseColor.a *= 0.12 + 0.42 * low * low;');
  });
  return material;
}

/** Each edge as a flat strip that turns to face you. */
function edgeStrips(edges: Float32Array): THREE.BufferGeometry {
  const count = edges.length / 6;
  const here = new Float32Array(count * 12), there = new Float32Array(count * 12), corner = new Float32Array(count * 8);
  const index: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = edges.subarray(i * 6, i * 6 + 3), b = edges.subarray(i * 6 + 3, i * 6 + 6);
    [[0, -1], [0, 1], [1, 1], [1, -1]].forEach(([end, side], k) => {
      here.set(end ? b : a, (i * 4 + k) * 3);
      there.set(end ? a : b, (i * 4 + k) * 3);
      corner.set([end, side], (i * 4 + k) * 2);
    });
    const k = i * 4;
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(here, 3));
  geometry.setAttribute('there', new THREE.BufferAttribute(there, 3));
  geometry.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  geometry.setIndex(index);
  return geometry;
}

/** A bright line with a soft amber halo: the same width on screen at any zoom, but never wider than a lantern's glow would be. */
function edgeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uPixel: { value: 2 / 800 } },
    vertexShader: `
      attribute vec3 there;
      attribute vec2 corner;
      uniform float uPixel;
      varying vec3 vStrip;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 away = mv.xyz - (modelViewMatrix * vec4(there, 1.0)).xyz;
        float len = max(length(away), 0.001);
        away /= len;
        float pixel = uPixel * max(-mv.z, 1.0) / projectionMatrix[1][1];
        float halfWidth = clamp(0.8, 2.0 * pixel, 7.0 * pixel);
        vec3 across = normalize(cross(corner.x > 0.5 ? away : -away, normalize(mv.xyz)) + vec3(1e-5));
        mv.xyz += (across * corner.y + away) * halfWidth;
        // Judged as if a little nearer, so the wall behind doesn't cut the halo.
        mv.xyz *= 1.0 - min(0.5 / max(-mv.z, 1.0), 0.5);
        gl_Position = projectionMatrix * mv;
        // How far across and along the strip, and its length, all in half widths.
        float whole = len / halfWidth;
        vStrip = vec3(corner.y, corner.x > 0.5 ? whole + 1.0 : -1.0, whole);
      }`,
    fragmentShader: `
      varying vec3 vStrip;
      void main() {
        float past = max(max(-vStrip.y, vStrip.y - vStrip.z), 0.0);
        float out_ = length(vec2(vStrip.x, past));
        if (out_ >= 1.0) discard;
        float halo = (1.0 - out_) * (1.0 - out_);
        float core = 1.0 - smoothstep(0.1, 0.3, out_);
        gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.86, 0.45), core), max(halo * 0.7, core * 0.95));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
