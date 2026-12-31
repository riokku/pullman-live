# 0272: Three places to fight, with hills, things to climb and tougher waves

## Context

Chris asked for the fight to be a bit harder, and for more varied places with changes in height and things about in them. It had only Main Street, which is flat and was empty between the kerbs.

## Decision

- **You choose where, on the same screen as your hero.** Your last choice is remembered. Each place is real, listed in `src/invasion/places.ts`:
  - **Main Street**, as before, now with crates, hay and a cheese wheel.
  - **Monroe Street** on College Hill, on derby day. It drops 8 m in that one block.
  - **Harvest Hill**, the top of a wheat field above the north side of town. Enemies come from every side.
- **Slopes matter.** Whoever you knock flies up to 45% further downhill, and less far uphill. Rolys roll faster down than up, and the mark on the ground always shows how far.
- **Hay stacks, crates and wagons** (`blocks.ts`) can be climbed and hidden behind. Jumping off one lands as a "cannonball" that bowls over everyone close by. They aren't safe for long: a Roly's ram bursts hay from under you or shakes you off (it costs no heart), Snaps aim up at you and Drifts dive on you there.
- **Giant cheese wheels** (`wheel.ts`) roll when they're bonked or someone's knocked into them, bowling over enemies, faster downhill. They never hurt you, and are back after 7 seconds.
- **Tougher waves.** Four instead of three, with more enemies, more of them attacking together, and shorter gaps between attacks later on. Their warnings are as long as ever, so it's busier but still fair. Each place has its own mix.

A pretend player, made to dodge late and miss some attacks, was hurt this often in a whole fight (24 fights each):

| | Before | Main Street | Monroe Street | Harvest Hill |
| --- | --- | --- | --- | --- |
| Cook | 1.0 | 3.3 | 2.5 | 4.2 |
| Farmer | 2.8 | 5.2 | 5.6 | 9.6 |

It won every fight. On Harvest Hill the Farmer ran out of hearts and got back up about once a fight. (Hill shapes were simplified, and it never climbs or hides.)

## Consequences

- A new place needs only an entry in `places.ts`; the tests check that nothing in it overlaps or blocks the start.
- Phones still get at most 9 enemies at once, and about as much to draw as before.
- The Farmer is hurt about twice as often as the Cook. That was so before, too. Harvest Hill is the hardest place, above all for them.
- The numbers come from a pretend player, so how hard it feels is for Chris to judge.
