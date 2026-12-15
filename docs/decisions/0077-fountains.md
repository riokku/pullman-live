# 0077: Fountains

## Context

OpenStreetMap maps four fountains in the map's area: one on campus, mapped by the outline of its basin (an octagon about 4 m across, at the north edge of a basketball court beside Waller Hall), and three mapped only as points, two downtown near the creek (one on the Downtown Riverwalk, one by NE Kamiaken Street) and one by a pond in the south-east. The aerial photos show the campus octagon clearly; the other three are too small to make out. The map drew none of them.

## Decision

- **Read from the map.** `tools/fetch-map.mjs` keeps every `amenity=fountain`: where it stands and, when it's mapped as an area, its outline.
- **A stone basin with a bowl on a pedestal.** `src/fountains.ts` builds a pale stone rim (0.3 m thick, 0.45 m above the highest ground round it) to the mapped outline, or a round basin 2.2 m across for a fountain mapped as a point. In the middle, a pedestal holds a bowl, sized to the basin.
- **Running water.** A jet rises from the bowl and falls back into it, a thin sheet spills over the bowl's lip, and rings spread across the pool below. The water mirrors the sky like the map's other water.
- **Turned off in winter.** The water runs in spring, summer and fall. In winter the basin stands empty, and snow settles on the stone. (Pullman's real fountains may be shut off on other dates; this is our choice, easy to change in `RUNNING`.)
- **Clear of streets and buildings.** A fountain mapped on a street or inside a building is moved to the nearest clear spot within 6 m, or left out. Bushes stay off the basin, and in drive mode the car bumps into it.

## Consequences

- The campus fountain stands where it is in real life, at its real size and shape.
- What sits in the middle of each fountain is a storybook guess: OpenStreetMap doesn't say, and the photos are too small to show.
- A fountain mapped only as a point always gets the same small round basin, whatever its real size.
