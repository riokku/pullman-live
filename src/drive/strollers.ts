import * as THREE from 'three';
import { cookPose } from '../invasion/poses';
import { farmerPose } from '../invasion/farmerPoses';
import { HEROES, type Hero, type HeroKind } from '../invasion/fight';
import { blend, type Pose } from '../invasion/poses';
import { loadCast, Rig } from '../invasion/rig';
import type { Walker } from './onFoot';

/** The Cook and the Farmer from the fight, out for a walk. Only downloaded the first time you get out of the car. */
export class Strollers {
  readonly group = new THREE.Group();
  private kind: HeroKind = 'cook';
  private pose: Pose = {};
  private strides = 0;

  private constructor(private readonly rigs: Record<HeroKind, Rig>) {
    this.group.name = 'on-foot';
    this.group.add(rigs.cook.group, rigs.farmer.group);
    this.show('cook');
  }

  static async load(): Promise<Strollers> {
    const cast = await loadCast();
    return new Strollers({ cook: new Rig(cast.get('cook')!), farmer: new Rig(cast.get('farmer')!) });
  }

  show(kind: HeroKind): void {
    this.kind = kind;
    this.pose = {};
    for (const each of ['cook', 'farmer'] as const) this.rigs[each].group.visible = each === kind;
  }

  /** How fast whoever's out runs (m/s). */
  get run(): number { return HEROES[this.kind].run; }

  /** Stands them at `w`, on ground `ground` metres up; `waving` has them say hello. */
  update(dt: number, clock: number, w: Walker, ground: number, waving: boolean): void {
    const rig = this.rigs[this.kind], pace = Math.min(1, Math.abs(w.speed) / this.run);
    // Backing away, the legs go the other way.
    this.strides += dt * Math.sign(w.speed) * pace * 13;
    // The poses are the fight's own: this is somebody in the middle of one, with nobody to fight.
    const hero: Hero = {
      kind: this.kind, x: w.x, z: w.z, vx: 0, vz: 0, heading: w.heading, hearts: 1, act: waving ? 'cheer' : 'free', t: 1,
      swing: 0, dashes: 0, safe: 0, y: w.up, vy: w.vy, landed: w.landed, floor: 0,
    };
    const { pose, quick } = (this.kind === 'cook' ? cookPose : farmerPose)(hero, clock, this.strides, pace);
    this.pose = blend(this.pose, pose, 1 - Math.exp(-dt * quick));
    rig.pose(this.pose);
    rig.stand(w.x, ground, w.z, w.heading, w.up + (waving ? 0.14 * Math.abs(Math.sin(clock * 6)) : 0));
  }
}
