import * as THREE from 'three';

const DUSK = new THREE.Color('#7f8fe0');

/** Turns the light on the town down to a blue dusk while a spell is cast, so the magic glows. */
export class Dusk {
  /** How dark it is, from 0 (as usual) to 1. */
  private dark = 0;
  /** The town's lights, as they were before it got dark. */
  private lights: { light: THREE.Light; strength: number; colour: THREE.Color }[] = [];

  /** `walls` are the painted town beyond the street, which no light falls on. */
  constructor(private readonly scene: THREE.Scene, private readonly walls: readonly THREE.MeshBasicMaterial[]) {}

  /** Eases towards `dark`. Call every frame. */
  update(dt: number, dark: number): void {
    if (!dark && !this.dark) return;
    if (!this.dark) this.lights = this.scene.children.filter((o): o is THREE.Light => o instanceof THREE.Light).map((light) => ({ light, strength: light.intensity, colour: light.color.clone() }));
    this.dark += (dark - this.dark) * (1 - Math.exp(-dt * 7));
    if (!dark && this.dark < 0.01) { this.lift(); return; }
    this.show();
  }

  private show(): void {
    const d = this.dark;
    for (const { light, strength, colour } of this.lights) { light.intensity = strength * (1 - 0.7 * d); light.color.copy(colour).lerp(DUSK, 0.65 * d); }
    for (const wall of this.walls) wall.color.set('#ffffff').lerp(DUSK, 0.65 * d).multiplyScalar(1 - 0.6 * d);
  }

  /** Straight back to how it was. */
  lift(): void { this.dark = 0; this.show(); this.lights = []; }
}
