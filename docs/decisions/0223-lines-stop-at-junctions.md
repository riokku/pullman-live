# 0223: Street lines stop at junctions

## Context

Each street's centre, lane and edge lines (decisions 0015 and 0038) were painted from one end of its line to the other. So they ran straight across every street they met: white edge lines crossed the mouths of side streets, yellow lines crossed each other in the middle of big junctions, and all of them ran under the crosswalks.

Aerial photos of six junctions (Bishop at Harvest and at King, Grimes at Ott, Terre View at Merman, Stadium Way at Grand and at North Fairway) show the same habit nearly everywhere. The paint stops short of the other street and starts again past it. No line runs through a crosswalk. Where a side street only joins on one side, the edge line on the far side runs on.

## Decision

- `src/junctionPaint.ts` cuts the lines: a metre short of the edge of any main or side street they meet, and 2.7 m either side of the middle of a painted crosswalk.
- At a T, the far edge line stays whole. The centre line stops.
- Lines run on past driveways and parking lot entrances, and where a street is only cut into stretches by the map.
- Bridges are left alone. Their lines are drawn as one straight slope.

## Consequences

- About 4% of the town's lane paint is gone, all of it inside junctions and crosswalks.
- Some real centre lines run on past a small side street, as Bishop's seem to at King Drive. The rule breaks them all.
- The dotted guide lines some big junctions have, and turn arrows, aren't drawn.
- Street corners are still square.
