import * as THREE from 'three';
import { NIGHT_UNIFORM } from '../dayNight';
import { LAMP_GLOW_PARS } from '../lampGlow';
import { patchShader } from '../shaderPatch';
import { BUS_LAMPS } from './busModel';

/**
 * The buses after dark (decision 0202): warm light through their windows, a lit destination sign,
 * and soft glows round the lamps like the cars'.
 */

/** Lights up a bus's windows, sign and lamps as night falls, as brightly as each corner's `glow` says. */
export function lightAfterDark(material: THREE.Material): void {
  // The light comes out tinted where the painting lies over a window (see `wearWrap`).
  patchShader(material, 'bus-lights', (shader) => {
    shader.uniforms.uBusNight = NIGHT_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vBusGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBusGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBusNight;\nvarying vec3 vBusGlow;\n#ifndef BUS_FILM\n#define BUS_FILM 1.0\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vBusGlow * BUS_FILM * uBusNight;');
  });
}

/** Buses are drawn up to 7 times their size from far off, to be easy to spot; their glows grow this much at most. */
const MOST_GROWN = 2.5;

let shape: THREE.BufferGeometry | undefined;
let material: THREE.ShaderMaterial | undefined;

/** The glows round one bus's lamps, two warm in front and two red behind. Every bus shares the shape and material. */
export function busGlows(): THREE.Points {
  shape ??= glowShape();
  material ??= glowMaterial();
  const { uScale } = material.uniforms;
  const glows = new THREE.Points(shape, material);
  glows.name = 'bus-glows';
  glows.raycast = () => {}; // never picked by taps or clicks
  const size = new THREE.Vector2();
  glows.onBeforeRender = (renderer) => { uScale.value = renderer.getDrawingBufferSize(size).y / 2; };
  return glows;
}

function glowShape(): THREE.BufferGeometry {
  const { front, back } = BUS_LAMPS;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...front, ...back].flat(), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([...front.flatMap(() => [1, 0.93, 0.75]), ...back.flatMap(() => [1, 0.12, 0.08])], 3));
  return geometry;
}

function glowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uNight: NIGHT_UNIFORM, uScale: { value: 400 } },
    vertexShader: `
      uniform float uScale;
      uniform float uNight;
      attribute vec3 color;
      varying vec3 vColour;
      ${LAMP_GLOW_PARS}
      void main() {
        vColour = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float width = glowWidth(-mv.z) * min(length(modelMatrix[0].xyz), ${MOST_GROWN.toFixed(1)});
        gl_Position = glowPlace(mv, width);
        gl_PointSize = uNight < 0.01 ? 0.0 : max(2.0, width * projectionMatrix[1][1] * uScale / -mv.z);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec3 vColour;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float light = smoothstep(1.0, 0.0, d) * 0.6 + smoothstep(0.45, 0.1, d);
        if (light * uNight < 0.004) discard;
        gl_FragColor = vec4(vColour * light, light * uNight);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
