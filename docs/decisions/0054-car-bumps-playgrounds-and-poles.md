# 0054: In drive mode the car bumps off playground equipment and street-light poles

## Context

The town's 30 playgrounds (decision 0049) and the street-light poles along its streets (decision 0052) were scenery only: in drive mode the car drove straight through them. Downtown's lamp posts, benches and bike racks were already solid (decision 0047). Chris chose: the car bumps off both.

## Decision

- **Solid, like downtown's lamp posts.** The car stops against them and bounces back, with a shake, a bump sound and maybe a dent, or slides along with sparks if it only grazes them. Nothing falls over, and the tractor can't flatten them.
- **Circles, the same as the car's body.** `src/drive/playAndPoles.ts` turns each into circles, sized from its drawn shape:
  - a street-light pole: its wooden foot, 0.2 m round (a light on a bridge has no pole of its own);
  - the play tower: its square deck, the ladder at the back and three circles down the slide;
  - the swings: a 1 m circle round each end's splayed legs, and one for each seat, so the car can't slip under the beam;
  - a spring rider: its round body.
- **Filed with the street furniture.** They join downtown's lamp posts and benches in the same index (`FurnitureIndex`), which now takes things added later: the playground equipment is placed a moment after the map first shows, and is added then.
- **Low things only.** A car flying high off a crest sails over them, as over the rest of the street furniture.

## Consequences

- Driving across a park or along the verge means steering round the equipment and the poles. The poles stand 2.1 m behind the curb, clear of the road itself.
- New kinds of play equipment need their circles in `PLAY_CIRCLES`; the code won't build without them.
- Tested in `tests/playAndPoles.test.ts`: poles become circles the size of their foot, push the car straight back out, and lights with no pole are skipped; every kind of equipment has circles, turned the way the piece is drawn; a swing set blocks its whole beam but not the ground beside it; and a spring rider pushes the car off.
