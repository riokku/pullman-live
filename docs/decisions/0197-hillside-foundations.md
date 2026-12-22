# 0197: Hillside foundations

## Context

A storybook house or apartment building keeps its ground floor level with the highest ground under it, so on a
slope its base shows on the downhill side: over 2 m on about 2,600 of 6,600 buildings, and a whole storey or more
on several hundred. The bases were one dark grey-brown stone, blank, and from a few streets away the hills
looked full of unfinished boxes.

## Decision

- **Warm masonry** (`src/foundations.ts`): about half fieldstone, a third painted block in a quiet version of the
  wall's own colour, and a fifth brick (never under a red or pink wall), picked by each building's seed.
- **Drawn in the buildings' own shader**, like the roof tiles: courses, larger patches of tone, a pale coping
  where the base meets the wall, a damp foot, moss, and climbing plants on some tall bases. Each part fades out
  where a pixel covers more than it does.
- **Corners carry their depth and height.** `paintedUv` holds how far below the top and above the ground each is,
  so the coping and the damp foot follow them. Where the ground bends along a wall, the base is split there.
- **Daylight basements.** Where at least 2.2 m shows, some buildings get small windows under those upstairs, some
  lit after dark, and some houses and apartment buildings one back door where the ground outside is level enough.
  They use the existing windows, doors and close-up woodwork.
- **These are invented.** The map doesn't say what any base is built of, nor who has a basement.
- **No basement garages.** The driveways are laid to the front of a house, so a garage door round the back
  would open onto a lawn.

## Consequences

- About 23,000 more triangles in town (1%), and no new meshes or draw calls.
- Snow and lamplight reach the bases as they do every other wall. Snow doesn't lie on the coping.
- 6,622 buildings change; 1,276 get basement windows and 410 a back door. Landmarks, shops, offices, halls,
  carports, barns and the plain blocks are built elsewhere and stay as they were.
- The desktop and phone grounds differ slightly, so a basement window near the 2.2 m limit can show on one and
  not the other.
