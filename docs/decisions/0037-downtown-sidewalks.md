# 0037: Downtown's sidewalks

## Context

Chris asked for downtown's sidewalks to match the rebuilt Main Street. His photos show pale concrete scored into squares, running from the curb right up to the shopfronts. A band of red brick runs along the curb, where the lamp posts and street trees stand, and stripes of red brick cross the sidewalk to the shops. On the map, every sidewalk is painted onto the one big ground picture as a cream strip 2.25 m wide. That picture has only about a pixel for every one or two metres, too coarse for bricks or score lines, and downtown's sidewalks are wider than 2.25 m, so grass showed between them and the shops.

## Decision

- **A surface of their own.** `src/downtownSidewalks.ts` lays both of Main's sidewalks from Grand Avenue to Spring Street as their own thin surface over the ground, following its slopes, under the tree grates.
- **Curb to shopfront.** Each sidewalk runs from the curb's face out to the first shop wall (measured every metre, from the map's building outlines), and a little way under it so no grass shows at its foot. Where there's no shop, as at a parking lot, it keeps to the width of the shops either side. It stops at the crossing streets; alleys and driveways don't cut it.
- **Painted paving.** A paving pattern drawn in code repeats along the walk: pale concrete with a soft mottle, scored into 1.6 m squares, a 1.5 m band of red brick in running bond along the curb, and a 0.6 m brick stripe across to the shops every 9.6 m. The band's width and the stripes' spacing are read roughly from photos, not measured.
- **Snow.** In snow the sidewalks whiten, a little less than the ground.

## Consequences

- Downtown Main has wide brick-banded concrete sidewalks up to the shops, as it does today.
- The crossing streets' own sidewalks, and the brick-paved corner bulb-outs with their planting beds, aren't changed yet; they can follow the same way.
- The painted ground shadows next to buildings don't show on these sidewalks; on computers, the real sun shadows still fall on them.
- Tested in `tests/downtownSidewalks.test.ts`: both sides paved, from the curb to the shops, stopping at crossing streets, taking in the street trees, and the surface facing up.
