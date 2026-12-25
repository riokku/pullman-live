# 0198: Flights of steps up to high front doors

## Context

On a slope a front door can be two metres or more above its front walk. The front step (decision 0051) was one block as tall as that, with nothing to climb. Against the new stone and brick bases (decision 0197) those grey blocks stood out.

## Decision

- Where the door is more than 0.65 m up and its walk is long enough, steps of 18 by 28 cm go from a landing down to the walk. They follow the ground, so they're longer where it falls away.
- Flights of 0.9 m or more have the apartments' open railings (decision 0184) on both sides, with a handrail.
- Doors with no walk get steps down to the grass, where nothing the map knows of (a street, driveway, tree, bush or building) is in the way. This was added in December 2026; until then they kept the block, which still stands where there isn't room.
- The steps are drawn in 500 m squares, so those out of view are skipped.

## Consequences

- About 1,200 houses get steps with railings. All the front steps together are 225,000 triangles, and only the squares in view are drawn.
- The steps are invented, as the front step was. The driving game's car still passes through them, as it did through the blocks.
- Tested in `tests/frontWalks.test.ts`.
