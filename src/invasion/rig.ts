import * as THREE from 'three';
import { peopleFinish } from '../peopleKit';
import { patchShader } from '../shaderPatch';
import type { Pose, Three } from './poses';

/** The fight's characters, sculpted by `tools/invasion/make.mjs` and downloaded only when a fight starts. */
export const CAST_URL = 'models/invasion/cast.glb';

interface BoneAt { name: string; parent: number; at: Three }
/** One character's shape and skeleton, shared by every one of them out on the street. */
export interface Figure { name: string; geometry: THREE.BufferGeometry; bones: BoneAt[] }

let cast: Promise<Map<string, Figure>> | null = null;

/** Downloads the characters, once: ask early and they'll be there when the fight is. (If it fails, asking again tries again.) */
export function loadCast(): Promise<Map<string, Figure>> {
  cast ??= downloadCast().catch((err: unknown) => { cast = null; throw err; });
  return cast;
}

async function downloadCast(): Promise<Map<string, Figure>> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  return castFrom((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(CAST_URL)).scene);
}

/** Everyone in the downloaded file, by name. */
export function castFrom(root: THREE.Object3D): Map<string, Figure> {
  const cast = new Map<string, Figure>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const name = o.name.split('_')[0];
    cast.set(name, { name, geometry: unpack(o.geometry, o.scale.x), bones: (o.userData as { bones: BoneAt[] }).bones });
  });
  return cast;
}

function unpack(packed: THREE.BufferGeometry, scale: number): THREE.BufferGeometry {
  const from = packed.getAttribute('position'), painted = packed.getAttribute('_painted'), held = packed.getAttribute('skinWeight'), count = from.count;
  const position = new Float32Array(count * 3), color = new Float32Array(count * 3), gloss = new Float32Array(count), weight = new Float32Array(count * 4), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    position.set([from.getX(i) * scale, from.getY(i) * scale, from.getZ(i) * scale], i * 3);
    c.setRGB(painted.getX(i), painted.getY(i), painted.getZ(i), THREE.SRGBColorSpace).toArray(color, i * 3);
    gloss[i] = painted.getW(i);
    const w = [held.getX(i), held.getY(i), held.getZ(i), held.getW(i)], all = w[0] + w[1] + w[2] + w[3] || 1;
    weight.set(w.map((v) => v / all), i * 4);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('normal', packed.getAttribute('normal'));
  shape.setAttribute('color', new THREE.BufferAttribute(color, 3));
  shape.setAttribute('gloss', new THREE.BufferAttribute(gloss, 1));
  shape.setAttribute('skinIndex', packed.getAttribute('skinIndex'));
  shape.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  shape.setIndex(packed.index);
  return shape;
}

/** The townspeople's finish, with a sky-lit edge so figures stand out from a busy street, shine on glossy parts, and a flash when hit. */
export function finish(flash: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  peopleFinish(material);
  patchShader(material, 'fighter', (shader) => {
    shader.uniforms.uFlash = flash;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float gloss;\nvarying float vGloss;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = gloss;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGloss;\nuniform float uFlash;')
      .replace('#include <opaque_fragment>', `
{
  vec3 toEye = normalize(vViewPosition);
  float edge = pow(1.0 - saturate(dot(normal, toEye)), 3.0);
  outgoingLight += (diffuseColor.rgb * 0.8 + 0.06) * edge * vec3(1.0, 0.86, 0.62);
  // A soft window of light on glossy things: eyes, boots, the copper pot.
  float shine = pow(saturate(dot(normal, normalize(toEye + vec3(-0.45, 0.8, 0.35)))), 26.0);
  outgoingLight += vec3(1.0, 0.95, 0.82) * shine * smoothstep(0.3, 0.95, vGloss) * 0.55;
  outgoingLight = mix(outgoingLight, vec3(1.0, 0.95, 0.8), uFlash);
}
#include <opaque_fragment>`);
  });
  return material;
}

const shift = new THREE.Vector3();

/** One character standing on the street, posed joint by joint. */
export class Rig {
  readonly group = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly bone: Record<string, THREE.Bone> = {};
  /** 0 to 1: how white it's flashing. */
  readonly flash = { value: 0 };
  private readonly rest: Record<string, THREE.Vector3> = {};

  constructor(figure: Figure) {
    const list = figure.bones.map(({ name, parent, at }) => {
      const bone = new THREE.Bone(), from = parent < 0 ? [0, 0, 0] : figure.bones[parent].at;
      bone.name = name;
      bone.rotation.order = 'YXZ';
      bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      this.rest[name] = bone.position.clone();
      this.bone[name] = bone;
      return bone;
    });
    figure.bones.forEach(({ parent }, i) => { if (parent >= 0) list[parent].add(list[i]); });
    this.mesh = new THREE.SkinnedMesh(figure.geometry, finish(this.flash));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.group.add(this.mesh);
    this.mesh.add(list[0]);
    this.mesh.bind(new THREE.Skeleton(list));
    // People stand a little shorter in the neck than they were sculpted.
    if (this.bone.chest) { this.rest.head.y -= 0.036; this.bone.head.position.y -= 0.036; }
  }

  pose(pose: Pose): void {
    for (const name in this.bone) {
      const bone = this.bone[name], turn = pose[name], moved = pose[`${name}.at`], size = pose[`${name}.size`];
      if (turn) bone.rotation.set(turn[0], turn[1], turn[2]);
      else bone.rotation.set(0, 0, 0);
      bone.position.copy(this.rest[name]);
      if (moved) bone.position.add(shift.fromArray(moved));
      if (size) bone.scale.set(size[0], size[1], size[2]);
      else bone.scale.set(1, 1, 1);
    }
  }

  /** Puts them on ground `y` up: whatever the knees do, the lower foot (or the seat of the trousers) is on it. */
  stand(x: number, y: number, z: number, heading: number, up: number, seated = false): void {
    const { group, bone } = this;
    group.position.set(x, y, z);
    group.rotation.y = heading;
    group.updateMatrixWorld(true);
    let low = Infinity;
    for (const foot of [bone.footL, bone.footR]) for (const z of [-0.06, 0.17]) low = Math.min(low, shift.set(0, -0.1, z).applyMatrix4(foot.matrixWorld).y);
    if (seated) low = Math.min(low, shift.set(0, -0.12, -0.05).applyMatrix4(bone.hips.matrixWorld).y);
    group.position.y += y - low + up;
    group.updateMatrixWorld(true);
  }

  dispose(): void { (this.mesh.material as THREE.Material).dispose(); this.mesh.skeleton.dispose(); }
}
