# 0309: A snow day, with a plough

## Context

Chris asked for more fun while driving, and for winter to feel natural and genuine to Pullman. Snow already lies on the map and makes the roads slippery, but there was nothing to do in it.

## Decision

A fifth errand, **❄ Snow day**: plough about 1 km from downtown up Sunnyside Hill to Sunnyside Elementary before the first bell.

- **Something to look after**, like the other errands: the way is in ten blocks (`src/drive/plough.ts`). A block counts if at least 60% of it was ploughed. The blade only works within 5 m of the line and up to 30 mph; faster than that, the snow flies over the sidewalks.
- **You see what you've done** (`src/drive/ploughPicture.ts`): the pickup gets a yellow blade and a flashing amber light, and leaves a cleared street with a bank of snow along its right side.
- **Always snowy.** The errand sets the map to a January morning with snow on the ground, whatever the real day, and puts everything back when you pick another game or stop driving. It uses the same switch the fights use (`TimeControl.stage`).

## Consequences

- It can be played in July.
- The cleared street is only a picture: the tyres grip it no better than the snow beside it, and it goes when the errand ends.
- The plough is invented, not a copy of one of the city's, and carries no name or logo.
