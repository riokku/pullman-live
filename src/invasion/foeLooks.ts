import type { Foe } from './fight';
import { type DriftAct, driftPose, type Look, type SnapAct, snapPose } from './foePoses';
import { gloat, rolyPose } from './poses';

/** What any foe looks like now, whichever kind it is. `cheering` while the hero's sat down. */
export function foeLook(f: Foe, time: number, cheering: boolean): Look {
  // (Round and round in the whirlwind, head over heels.)
  const whirled = f.act === 'whirled', tied = f.act === 'stagger' && f.tangled && f.t > 0.3;
  if (f.kind === 'roly') return cheering && f.act === 'walk' ? { pose: gloat(time + f.id), quick: 14, turn: 0 } : rolyPose(f, time);
  const act = whirled ? 'flung' : tied ? 'tangled' : f.act === 'walk' && f.kind === 'drift' ? 'float' : f.act === 'climb' ? 'arrive' : f.act;
  const look = f.kind === 'snap' ? snapPose(act as SnapAct, f.t, time, f.id) : driftPose(act as DriftAct, f.t, time, f.id);
  return whirled ? { ...look, turn: look.turn + f.t * 6 } : look;
}
