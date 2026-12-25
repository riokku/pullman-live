import * as THREE from 'three';
import type { DayNight } from './dayNight';
import { isBare } from './bareTrees';
import { patchShader } from './shaderPatch';
import { castersPrint, ShadowRedraw, snapToTexels } from './shadowRedraw';

/** Real shadows cover this far around the middle of the view, in metres. */
const REACH = 420;
/** How far surfaces are held off their own shadows (metres), at the usual reach. */
const USUAL_BIAS = 0.6;
/** How many dots across the shadows are drawn. */
const MAP = 4096;
/** Beyond this camera distance the view is too wide for real shadows to show; painted ones take over. */
const MAX_VIEW_DISTANCE = 1600;

/**
 * Real shadows from the sun near the middle of the view, on computers. Away
 * from the middle (and when zoomed far out) the painted soft shadows stay.
 * They're drawn again only when something in them has changed (`shadowRedraw.ts`).
 */
export class SunShadows {
  private fade = 0;
  /** How far they cover just now. */
  private reach = REACH;
  private readonly redraw = new ShadowRedraw();
  private readonly facing = new THREE.Vector3();
  /** How many times the shadows have been drawn (for measuring). */
  draws = 0;
  private readonly uniforms = {
    uPainted: { value: null as THREE.Texture | null },
    uRealCentre: { value: new THREE.Vector2() },
    uRealReach: { value: REACH },
    uRealAmount: { value: 0 },
  };

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly sun: THREE.DirectionalLight,
    private readonly scene: THREE.Scene,
    terrainMaterial: THREE.MeshLambertMaterial,
    paintedShadows: HTMLCanvasElement,
  ) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(MAP, MAP);
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -REACH;
    cam.right = cam.top = REACH;
    cam.near = 50;
    cam.far = 4000;
    cam.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = USUAL_BIAS;
    sun.shadow.intensity = 0;
    sun.shadow.autoUpdate = false;
    scene.add(sun.target);

    const painted = new THREE.CanvasTexture(paintedShadows);
    painted.colorSpace = THREE.SRGBColorSpace;
    this.uniforms.uPainted.value = painted;
    const uniforms = this.uniforms;
    patchShader(terrainMaterial, 'painted-shadows', (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec2 vGroundXZ;
uniform sampler2D uPainted;
uniform vec2 uRealCentre;
uniform float uRealReach;
uniform float uRealAmount;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec4 painted = texture2D(uPainted, vMapUv);
  // Fade painted shadows out where real ones are drawn, with a soft edge.
  float near = 1.0 - smoothstep(uRealReach * 0.55, uRealReach * 0.85, distance(vGroundXZ, uRealCentre));
  diffuseColor.rgb = mix(diffuseColor.rgb, painted.rgb, painted.a * (1.0 - uRealAmount * near));
}`);
    });
  }

  /**
   * Draws the shadows only this close round the middle of the view (metres), so they're fine enough for
   * people seen close up; `null` for the usual reach.
   */
  closeUp(reach: number | null): void {
    this.reach = this.uniforms.uRealReach.value = reach ?? REACH;
    const { camera } = this.sun.shadow;
    camera.left = camera.bottom = -this.reach;
    camera.right = camera.top = this.reach;
    camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = (USUAL_BIAS * this.reach) / REACH;
    // Close up they're drawn every frame, so with half as many dots; they're still far finer.
    this.sun.shadow.mapSize.setScalar(reach ? MAP / 2 : MAP);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.redraw.reset();
  }

  /** Call every frame: keeps the shadows centred on what you're looking at. */
  update(dt: number, target: THREE.Vector3, camera: THREE.Camera, dayNight: DayNight, driving: boolean): void {
    const viewDistance = camera.position.distanceTo(target);
    const close = viewDistance < MAX_VIEW_DISTANCE;
    const sunUp = dayNight.altitude > 2;
    const want = close && sunUp ? 1 : 0;
    this.fade += THREE.MathUtils.clamp(want - this.fade, -dt * 2, dt * 2);
    // Sun low in the sky: long, softer shadows.
    // Shadows fade under cloud, when the sun is hidden.
    const strength = THREE.MathUtils.smoothstep(dayNight.altitude, 2, 12) * (1 - 0.85 * Math.max(dayNight.cloudiness, dayNight.haze));
    this.sun.shadow.intensity = 0.8 * this.fade * strength;
    this.uniforms.uRealAmount.value = this.fade * strength;
    this.uniforms.uRealCentre.value.set(target.x, target.z);
    const due = this.redraw.due(dt, {
      showing: this.sun.shadow.intensity > 0,
      driving,
      centre: target,
      viewDistance,
      sun: dayNight.sunDirection,
      eye: camera.position,
      facing: camera.getWorldDirection(this.facing),
      bare: isBare(),
      casters: castersPrint(this.scene),
    });
    if (!due) return;
    // Snap to whole shadow-map texels, so shadows don't shimmer or jump when they're drawn round a new middle.
    const texel = (this.reach * 2) / this.sun.shadow.mapSize.x;
    this.sun.target.position.copy(snapToTexels(target, dayNight.sunDirection, texel));
    this.sun.target.updateMatrixWorld();
    this.sun.position.copy(this.sun.target.position).addScaledVector(dayNight.sunDirection, 1500);
    this.sun.shadow.needsUpdate = true;
    this.draws++;
  }
}
