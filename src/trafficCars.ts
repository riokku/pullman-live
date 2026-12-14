import * as THREE from 'three';
import { TRAFFIC_CARS, buildCar } from './carKit';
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

/** The traffic looks, one geometry each, ready for `AmbientLife.dressCars`: the storybook cars built in code (`carKit.ts`). */
export async function loadTrafficLooks(): Promise<THREE.BufferGeometry[]> {
  return TRAFFIC_CARS.map((spec) => trafficLook(buildCar(spec)));
}

/**
 * A car model as one traffic look: every triangle lit flat, its body marked to take each car's
 * colour (`paint` 1, drawn white) and everything else in the model's own colours (`paint` 0).
 * It's scaled to `TRAFFIC_LENGTH` long, centred front to back, and keeps its wheels on the ground.
 */
export function trafficLook(root: THREE.Object3D, leaveOut?: RegExp): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const paint: number[] = [];
  const give: number[] = [];
  const tail: number[] = [];
  const signal: number[] = [];
  const v = new THREE.Vector3();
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
    const light = geometry.getAttribute('light');
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      const at = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(position, at).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      if (light) colours.push(colour.r * light.getX(at), colour.g * light.getY(at), colour.b * light.getZ(at));
      else colours.push(colour.r, colour.g, colour.b);
      paint.push(painted ? 1 : 0);
      give.push(WHEEL.test(material.name) ? 0 : 1);
      tail.push(TAIL.test(material.name) ? 1 : 0);
      signal.push(LAMP.test(material.name) ? Math.sign(v.x) : 0);
    }
  });
  const look = new THREE.BufferGeometry();
  look.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  look.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  look.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 1));
  look.setAttribute('give', new THREE.Float32BufferAttribute(give, 1));
  look.setAttribute('tail', new THREE.Float32BufferAttribute(tail, 1));
  look.setAttribute('signal', new THREE.Float32BufferAttribute(signal, 1));
  look.computeBoundingBox();
  const box = look.boundingBox!;
  const scale = TRAFFIC_LENGTH / (box.max.z - box.min.z);
  look.translate(0, 0, -(box.max.z + box.min.z) / 2).scale(scale, scale, scale);
  look.computeVertexNormals();
  look.computeBoundingBox();
  // Where each wheel's axle is, so the wheels can turn (see `rollWheels`).
  look.userData.wheelRadius = markWheelAxles(look);
  look.deleteAttribute('give');
  return look;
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
