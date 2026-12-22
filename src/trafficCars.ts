import * as THREE from 'three';
import { DUST, TRAFFIC_CARS, buildCar } from './carKit';
import { markWheelAxles } from './drive/wheels';
import { patchShader } from './shaderPatch';

/**
 * How long every traffic car is drawn (metres): the size the drive mode bumps into
 * (`vehicleCircles(..., 4.4, 1.8)` in main.ts), so each look is scaled to fit it.
 */
export const TRAFFIC_LENGTH = 4.4;

/** Model parts whose material name ends like this take the traffic car's own colour. */
const PAINT = /_paint$/;
/** ...and these are the tyres and hubcaps, which turn as the car drives (the same parts `drive/carModels.ts` keeps from denting). */
const WHEEL = /_(tyre|hub)$/;
/** ...and these are the tail lamps, which light up red when the car brakes (see `lightBrakes`). */
const TAIL = /_tail$/;
/** ...and these are the headlamps and tail lamps, which blink amber as turn signals on their side (see `blinkSignals`). */
const LAMP = /_(lamp|tail)$/;

/**
 * The traffic looks, one geometry each, ready for `AmbientLife.dressCars`: the storybook cars built
 * in code (`carKit.ts`). Each carries its simple shape, for far off, in `userData.far` (see `carDetail.ts`).
 */
export async function loadTrafficLooks(): Promise<THREE.BufferGeometry[]> {
  return TRAFFIC_CARS.map((spec) => {
    const look = trafficLook(buildCar(spec));
    look.userData.far = trafficLook(buildCar(spec, 'far'));
    return look;
  });
}

/**
 * A car model as one traffic look, its curves shading smoothly as the model's own normals do, its
 * body marked to take each car's colour (`paint` 1, drawn white; a little less where it's dusty)
 * and everything else in the model's own colours (`paint` 0).
 * It's scaled to `TRAFFIC_LENGTH` long, centred front to back, and keeps its wheels on the ground.
 */
export function trafficLook(root: THREE.Object3D, leaveOut?: RegExp): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  const paint: number[] = [];
  const give: number[] = [];
  const tail: number[] = [];
  const signal: number[] = [];
  const v = new THREE.Vector3();
  const upright = new THREE.Matrix3();
  const shown = new THREE.Color();
  const white = new THREE.Color('#ffffff');
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    if (leaveOut?.test(material.name)) return;
    const painted = PAINT.test(material.name);
    const colour = painted ? white : material.color ?? white;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    // The storybook cars carry their painted light, which tints every part (the car's own colour included).
    const light = geometry.getAttribute('light'), dust = geometry.getAttribute('dust');
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    const normal = geometry.getAttribute('normal');
    upright.getNormalMatrix(object.matrixWorld);
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      const at = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(position, at).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      // Dust lies over the car's own colour, so the paint shows that much less through it.
      const dusty = dust ? dust.getX(at) : 0;
      shown.copy(colour).lerp(DUST, dusty);
      if (light) colours.push(shown.r * light.getX(at), shown.g * light.getY(at), shown.b * light.getZ(at));
      else colours.push(shown.r, shown.g, shown.b);
      paint.push(painted ? 1 - dusty : 0);
      give.push(WHEEL.test(material.name) ? 0 : 1);
      tail.push(TAIL.test(material.name) ? 1 : 0);
      signal.push(LAMP.test(material.name) ? Math.sign(v.x) : 0);
      v.fromBufferAttribute(normal, at).applyMatrix3(upright).normalize();
      normals.push(v.x, v.y, v.z);
    }
  });
  const look = new THREE.BufferGeometry();
  look.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  look.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  look.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  look.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 1));
  look.setAttribute('give', new THREE.Float32BufferAttribute(give, 1));
  look.setAttribute('tail', new THREE.Float32BufferAttribute(tail, 1));
  look.setAttribute('signal', new THREE.Float32BufferAttribute(signal, 1));
  look.computeBoundingBox();
  const box = look.boundingBox!;
  const scale = TRAFFIC_LENGTH / (box.max.z - box.min.z);
  look.translate(0, 0, -(box.max.z + box.min.z) / 2).scale(scale, scale, scale);
  look.computeBoundingBox();
  // Where each wheel's axle is, so the wheels can turn (see `rollWheels`).
  look.userData.wheelRadius = markWheelAxles(look);
  look.deleteAttribute('give');
  return look;
}

/**
 * The painted finish for the cars, in place of the town's `paintedFinish`, whose strokes stay put
 * in the world and change with every flat facet: a car's go along its own body and move with it.
 * Its curves shade smoothly.
 */
export function carFinish(material: THREE.MeshLambertMaterial): void {
  material.flatShading = false;
  patchShader(material, 'car-finish', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOnCar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnCar = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vOnCar;
// A hash without sin(), so it looks the same on phones.
float carHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float carNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(carHash(i), carHash(i + vec2(1.0, 0.0)), f.x),
             mix(carHash(i + vec2(0.0, 1.0)), carHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.2));
  // Long soft strokes from nose to tail, fading out where they would only shimmer.
  float stroke = carNoise(vec2(vOnCar.z * 1.4 + 20.0, (vOnCar.y + vOnCar.x * 0.7) * 8.0 + 40.0));
  c *= 1.0 + (stroke - 0.5) * 0.14 * (1.0 - smoothstep(0.03, 0.12, length(fwidth(vOnCar))));
  diffuseColor.rgb = c;
}`);
  });
}

/**
 * Lets an instanced material turn each instance's wheels: corners with a `wheelAxle` (its wheel's
 * axle middle, and 1) turn about that axle by the instance's `wheelSpin` (radians, forward is
 * positive), so all of a car's wheels roll together without being separate parts. Geometry
 * without wheels should carry `wheelAxle` 0s.
 */
export function rollWheels(material: THREE.Material): void {
  patchShader(material, 'roll-wheels', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 wheelAxle;\nattribute float wheelSpin;')
      // The way each corner faces turns with it, so the light stays put as the wheel goes round.
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if (wheelAxle.w > 0.5) {
          float nc = cos(wheelSpin), ns = sin(wheelSpin);
          objectNormal = vec3(objectNormal.x, objectNormal.y * nc - objectNormal.z * ns, objectNormal.y * ns + objectNormal.z * nc);
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (wheelAxle.w > 0.5) {
          vec3 fromAxle = transformed - wheelAxle.xyz;
          float c = cos(wheelSpin), s = sin(wheelSpin);
          transformed = wheelAxle.xyz + vec3(fromAxle.x, fromAxle.y * c - fromAxle.z * s, fromAxle.y * s + fromAxle.z * c);
        }`);
  });
}

/**
 * Lets an instanced material light each instance's tail lamps: corners marked `tail` 1 glow red
 * while the instance's `braking` is 1 (by day as well as by night). Geometry without tail lamps
 * should carry `tail` 0s.
 */
export function lightBrakes(material: THREE.Material): void {
  patchShader(material, 'light-brakes', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tail;\nattribute float braking;\nvarying float vBrake;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrake = tail * braking;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBrake;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.08, 0.04) * 1.4 * vBrake;');
  });
}

/**
 * Lets a vertex-coloured, instanced material colour only the corners marked `paint` 1 with each
 * instance's colour; the rest keep their own colour. Geometry without `paint` should carry 1s.
 */
export function paintByInstance(material: THREE.Material): void {
  patchShader(material, 'paint-by-instance', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <color_pars_vertex>', '#include <color_pars_vertex>\nattribute float paint;')
      .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace(
        'vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, paint);'));
  });
}

/**
 * Lets an instanced material blink each instance's turn signals: corners marked `signal` 1 (the
 * lamps on the left, +x) or -1 (on the right) turn amber and glow while the instance's `indicate`
 * is the same. Geometry without lamps should carry `signal` 0s.
 */
export function blinkSignals(material: THREE.Material): void {
  patchShader(material, 'blink-signals', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float signal;\nattribute float indicate;\nvarying float vBlink;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlink = step(0.5, signal * indicate);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBlink;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.12), vBlink);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.5, 0.05) * 1.2 * vBlink;');
  });
}
