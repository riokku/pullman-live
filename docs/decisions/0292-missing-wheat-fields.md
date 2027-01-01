# 0292: The wheat fields the map leaves out

## Context

Chris asked for nothing in town to look barren or plain. A tour at street level showed the biggest bland areas were the open hills: about a third of the map was one smooth, mown-looking green. Aerial photos show why. Much of it is wheat, but OpenStreetMap has only some of Pullman's fields, so the rest were drawn as lawn.

## Decision

- The missing fields are traced by hand from aerial photos into `src/tracedFields.ts`: west of Military Hill, along the northern edge, round the Hopkins Court labs, south of Bishop Boulevard, and out past Johnson Road.
- Each outline follows the edge of the ploughed ground. The brushy gullies, creeks and farmyards between fields stay grass, as in the photos.
- They join the map's own fields when it loads (`addTracedFields`), so they get the same painted strips, seasons, fallow soil and snow, and no trees are planted in them.

## Consequences

- The fields run right into the painted countryside past the map's edge, so the edge no longer shows as a line between lawn and wheat.
- Which fields lie fallow is still made up, from the seeded generator.
- Fields change: new housing will need an outline moved. `tests/tracedFields.test.ts` fails if a field covers a mapped building or street.
- The open ground that isn't farmed is still drawn as lawn. That comes next.
