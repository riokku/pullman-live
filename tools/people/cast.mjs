// Who's in town: how each person is sculpted, how tall they are, and how they stand and carry things.
import * as folk from './folk.mjs';

/** Arms hanging easy, a little bent. */
const EASY = { armL: [0.03, 0, -0.43], armR: [0.03, 0, 0.43], foreL: [-0.26, 0, 0], foreR: [-0.26, 0, 0] };
const EMPTY_HANDS = ['tool', 'bot', 'botarm'];
/**
 * `size` is their height against a grown-up's, `head` their head's against their body's and `leg` how much longer
 * their legs are (metres); `pose` turns joints (radians, as x, y, z); `without` leaves out what these bones carry.
 */
const who = (sculpt, size, head, leg, pose = {}, without = EMPTY_HANDS) => ({ sculpt, size, head, leg, pose: { ...EASY, ...pose }, without });

export const CAST = {
  fan: who(folk.fan, 1.05, 0.95, 0.03, { armL: [0.03, 0, -0.38], armR: [0.03, 0, 0.38] }),
  professor: who(folk.professor, 1.06, 0.9, 0.06, { armL: [0.02, 0, -0.3], foreL: [-0.7, -0.3, 0] }),
  nan: who(folk.nan, 0.87, 1.03, -0.03, { armL: [-0.05, 0, -0.3], foreL: [-1.0, -0.2, 0], basket: [1.0, 0, 0], armR: [0.03, 0, 0.34] }),
  pip: who(folk.pip, 0.66, 1.27, -0.05, { armR: [-0.5, 0.1, 0.3], foreR: [-0.95, 0, 0], armL: [0.05, 0, -0.25] }, []),
  courier: who(folk.courier, 0.97, 0.95, 0.04),
  driver: who(folk.driver, 1.02, 0.95, -0.01, { armL: [0.03, 0, -0.34], armR: [0.03, 0, 0.34] }),
  robotics: who(folk.robotics, 0.91, 1, 0, { armL: [0.03, 0, -0.36], armR: [0.03, 0, 0.36] }),
  freshman: who(folk.freshman, 1.08, 0.9, 0.07, { armR: [-0.3, 0, 0.42], foreR: [-1.15, 0.35, 0], head: [0.1, 0, 0] }),
  artist: who(folk.artist, 0.94, 0.98, 0.02),
  mechanic: who(folk.mechanic, 0.94, 0.98, -0.02),
  road: who(folk.road, 1.12, 0.88, 0.04, { armL: [0.03, 0, -0.36], armR: [0.03, 0, 0.36] }),
  elder: who(folk.elder, 1.0, 0.93, 0.03, { spine: [0.06, 0, 0], head: [-0.06, 0, 0] }),
  you: who(folk.you, 1, 0.97, 0.01),
  sophomore: who(folk.sophomore, 0.93, 0.98, 0.01, { armL: [0.03, 0, -0.4], armR: [0.03, 0, 0.4] }),
  coder: who(folk.coder, 1.07, 0.9, 0.06),
  nurse: who(folk.nurse, 0.96, 0.97, 0),
  dad: who(folk.dad, 1.08, 0.92, 0.03, { armL: [0.03, 0, -0.36], armR: [0.03, 0, 0.36] }),
  grower: who(folk.grower, 1.0, 0.95, 0, { armL: [0.03, 0, -0.36], armR: [0.03, 0, 0.36], spine: [0.04, 0, 0] }),
  teacher: who(folk.teacher, 0.86, 1.02, -0.02),
  skipper: who(folk.skipper, 0.7, 1.2, -0.03),
  kid: who(folk.kid, 0.76, 1.14, -0.01),
  barista: who(folk.barista, 1.03, 0.93, 0.04),
  scholar: who(folk.scholar, 0.92, 0.98, 0.02),
  shorts: who(folk.shorts, 1.08, 0.93, 0.02, { armL: [0.03, 0, -0.34], armR: [0.03, 0, 0.34] }),
  jules: who(folk.jules, 0.97, 0.96, 0.03),
};
