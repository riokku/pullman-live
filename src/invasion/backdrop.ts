import * as THREE from 'three';
import { patience } from '../comeIn';

/** How far the painted walls reach above and below eye level (metres). */
const ABOVE = 48, BELOW = 24;

/**
 * The rest of the town, painted once all the way round on four walls, like a film set, so a fight has
 * the hills behind it without drawing them every frame. The walls stand just where `NearbyOnly` stops
 * keeping things: what's on them is everything beyond, seen from the middle of the street.
 */
export class Backdrop {
  readonly group = new THREE.Group();
  /** What the walls are painted with. */
  readonly paints: THREE.MeshBasicMaterial[] = [];
  private readonly walls: { target: THREE.WebGLRenderTarget; yaw: number }[] = [];
  private readonly eye: THREE.PerspectiveCamera;

  constructor(x: number, y: number, z: number, reach: number, dots: number) {
    this.group.name = 'fight-backdrop';
    this.group.position.set(x, y, z);
    this.eye = new THREE.PerspectiveCamera();
    this.eye.position.copy(this.group.position);
    const shape = new THREE.PlaneGeometry(reach * 2, ABOVE + BELOW).translate(0, (ABOVE - BELOW) / 2, -reach);
    for (let i = 0; i < 4; i++) {
      const target = new THREE.WebGLRenderTarget(dots, Math.round((dots * (ABOVE + BELOW)) / (reach * 2)), { samples: 4, colorSpace: THREE.SRGBColorSpace });
      const paint = new THREE.MeshBasicMaterial({ map: target.texture, fog: false, toneMapped: false }), wall = new THREE.Mesh(shape, paint);
      this.paints.push(paint);
      wall.rotation.y = i * Math.PI / 2;
      wall.raycast = () => {};
      this.group.add(wall);
      this.walls.push({ target, yaw: wall.rotation.y });
    }
    this.eye.near = reach;
  }

  /** To the middle of another place. It needs painting again. */
  moveTo(x: number, y: number, z: number): void { this.group.position.set(x, y, z); this.eye.position.copy(this.group.position); }

  /**
   * Gets the graphics card ready to paint the scene, all at once and off the main thread on most browsers.
   * (Painting to a picture needs its own version of every surface's shader: left to `paint`, they're made one after another, which took 18 seconds.)
   */
  async getReady(renderer: THREE.WebGLRenderer, scene: THREE.Scene): Promise<void> {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(this.walls[0].target);
    const ready = renderer.compileAsync(scene, this.eye);
    renderer.setRenderTarget(was);
    await patience(ready.catch(() => undefined));
  }

  /** Paints what's in the scene now. `ready` is called with the camera before each wall. */
  paint(renderer: THREE.WebGLRenderer, scene: THREE.Scene, far: number, ready: (camera: THREE.Camera) => void): void {
    const { eye } = this, { near } = eye, was = renderer.getRenderTarget(), shown = this.group.visible;
    this.group.visible = false;
    eye.far = far;
    // Lopsided: more is wanted above eye level than below it.
    eye.projectionMatrix.makePerspective(-near, near, ABOVE, -BELOW, near, far, eye.coordinateSystem);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    for (const { target, yaw } of this.walls) {
      eye.rotation.y = yaw;
      eye.updateMatrixWorld(true);
      ready(eye);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
    }
    renderer.setRenderTarget(was);
    this.group.visible = shown;
  }
}
