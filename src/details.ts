import * as THREE from 'three';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import type { Terrain } from './terrain';

/** Seconds since the map opened, shared by the small moving details. */
export const DETAIL_TIME = { value: 0 };

/**
 * Gentle moving sparkles on the river and creeks. They fade away when zoomed
 * far out, where they would only flicker.
 */
export function addWaterShimmer(terrainMaterial: THREE.MeshLambertMaterial): void {
  patchShader(terrainMaterial, 'water-shimmer', (shader) => {
    shader.uniforms.uDetailTime = DETAIL_TIME;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWaterXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;\nuniform float uDetailTime;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  float water = clamp((c.b - c.g) * 8.0, 0.0, 1.0) * step(0.6, c.b);
  vec2 p = vWaterXZ;
  float t = uDetailTime;
  float wave = sin(p.x * 0.9 + t * 1.3) * sin(p.y * 0.8 - t * 1.1) + sin((p.x - p.y) * 0.55 + t * 1.9) * 0.7;
  float sparkle = smoothstep(0.95, 1.55, wave);
  // Fade out when one pixel covers more than about a metre and a half of ground.
  float near = 1.0 - smoothstep(0.6, 1.6, fwidth(p.x) + fwidth(p.y));
  diffuseColor.rgb = mix(c, c * 0.9, water * near * 0.5 * (0.5 + 0.5 * sin(wave * 2.0)));
  diffuseColor.rgb += vec3(0.16, 0.17, 0.16) * sparkle * water * near;
}`);
  });
}

interface Flock { x: number; z: number; height: number; radius: number; speed: number; drift: number; age: number }

const FLOCKS = 5;
const PER_FLOCK = 7;

/** A small bird with its wings out, about 1.4 m across (a little big, so you can spot them). */
function birdGeometry(): THREE.BufferGeometry {
  const v = [
    // left wing, body, right wing: two thin triangles meeting at the body
    -0.7, 0, -0.15, 0, 0, 0.25, 0, 0, -0.2,
    0, 0, 0.25, 0.7, 0, -0.15, 0, 0, -0.2,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A few flocks of birds circling over the town in the daytime, near where
 * you're looking. They go to roost at night.
 */
export class Birds {
  readonly mesh: THREE.InstancedMesh;
  private readonly flocks: Flock[] = [];
  private readonly rand = seededRandom(7);
  private readonly offsets: { angle: number; radius: number; lift: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(private readonly terrain: Terrain) {
    const count = FLOCKS * PER_FLOCK;
    const geometry = birdGeometry();
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) phase[i] = this.rand() * Math.PI * 2;
    geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    const material = new THREE.MeshBasicMaterial({ color: '#3b3f46', side: THREE.DoubleSide });
    patchShader(material, 'flap', (shader) => {
      shader.uniforms.uDetailTime = DETAIL_TIME;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aPhase;\nuniform float uDetailTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
// Flap: wingtips go up and down, with an occasional glide.
float flap = sin(uDetailTime * 11.0 + aPhase) * (0.6 + 0.4 * sin(uDetailTime * 0.7 + aPhase));
transformed.y += abs(position.x) * flap * 0.55;`);
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.name = 'birds';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    for (let f = 0; f < FLOCKS; f++) this.flocks.push({ x: 1e9, z: 1e9, height: 0, radius: 0, speed: 0, drift: 0, age: 0 });
    for (let i = 0; i < count; i++) {
      this.offsets.push({ angle: (this.rand() - 0.5) * 0.9, radius: (this.rand() - 0.5) * 14, lift: (this.rand() - 0.5) * 6 });
    }
  }

  private place(f: Flock, cx: number, cz: number, reach: number): void {
    const a = this.rand() * Math.PI * 2, d = reach * (0.2 + 0.7 * this.rand());
    f.x = cx + Math.cos(a) * d;
    f.z = cz + Math.sin(a) * d;
    f.height = 28 + this.rand() * 30;
    f.radius = 30 + this.rand() * 45;
    f.speed = (this.rand() < 0.5 ? -1 : 1) * (0.12 + this.rand() * 0.1);
    f.drift = this.rand() * Math.PI * 2;
    f.age = 0;
  }

  /** `daylight` is 1 by day and 0 at night. */
  update(dt: number, target: THREE.Vector3, cameraDistance: number, daylight: number): void {
    this.mesh.visible = cameraDistance < 1500 && daylight > 0.05;
    if (!this.mesh.visible) return;
    const reach = THREE.MathUtils.clamp(cameraDistance * 1.2, 250, 1000);
    const t = DETAIL_TIME.value;
    this.flocks.forEach((f, fi) => {
      f.age += dt;
      if (Math.abs(f.x - target.x) > reach * 1.1 || Math.abs(f.z - target.z) > reach * 1.1) this.place(f, target.x, target.z, reach);
      // The whole flock wanders slowly while it circles.
      f.x += Math.cos(f.drift + t * 0.05) * dt * 2.5;
      f.z += Math.sin(f.drift + t * 0.05) * dt * 2.5;
      const ground = this.terrain.heightAt(f.x, f.z);
      const grow = Math.min(1, f.age * 0.8) * Math.min(1, daylight * 2);
      for (let b = 0; b < PER_FLOCK; b++) {
        const i = fi * PER_FLOCK + b, o = this.offsets[i];
        const angle = t * f.speed + o.angle;
        const r = f.radius + o.radius;
        this.p.set(f.x + Math.cos(angle) * r, ground + f.height + o.lift + Math.sin(t * 0.6 + b) * 1.5, f.z + Math.sin(angle) * r);
        // Face along the circle, banking into the turn.
        const heading = Math.atan2(-Math.sin(angle) * f.speed, Math.cos(angle) * f.speed);
        this.q.setFromEuler(this.e.set(0, heading, -Math.sign(f.speed) * 0.25, 'YXZ'));
        this.s.setScalar(grow * 1.6);
        this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
