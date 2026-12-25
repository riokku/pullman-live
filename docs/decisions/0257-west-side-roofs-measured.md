# 0257: Sunnyside Hill's and West Pullman's houses built to their measured shapes

## Context

Decisions 0248 and 0251 gave the houses on three hills their real roofs. The two western areas still had made-up ones. Each hill also made the main program bigger, and nobody had measured by how much. Some pale roofs looked white and patchy.

## Decision

- **The same method**: 1,457 houses and garages on Sunnyside Hill and 609 in West Pullman, from the 2024 USGS lidar and the April 2025 Esri aerial photo. The browser never calls either.
- **The roofs load as a data file.** `public/data/house-roofs.json` holds every hill's roofs, a fifth smaller than the lines they were in the program. The readable lines are in `tools/house-survey/roofs/`; its `pack` step makes the file.
- **Mobile homes get low, shallow roofs** of smooth sheet that barely pass the walls, not tiles. The lidar shows many of them only 10 to 17 cm higher along the middle; we draw 30 cm so it can be seen. This also changes 69 homes on the first three hills.
- **White only where it's really white.** Light grey and tan shingles in full sun had been painted white. 109 roofs on the first three hills were read again from the photo, and pale tiles now vary less from one to the next.

## What it costs

Measured before and after in one sitting on one computer:

| | Before | After |
| --- | --- | --- |
| Main program, compressed | 882 KB | 740 KB |
| Roof data, compressed | in the program | 164 KB |
| All code, styles and map data files, compressed | 2,255 KB | 2,278 KB |
| Triangles, all buildings | 1,795,807 | 1,954,535 (9% more) |
| Building them all, typical time | 5.0 s | 5.6 s |

The build time is from our test runner; only the difference means much. No phone was available to test on.

## Guesses and gaps

- 543 roof parts, mostly under trees, and 137 small bits of outline are guessed from the parts beside them. 50 houses have only a roof colour, because the lidar shows no clear roof there.
- About a dozen of those outlines have no house in the photo: bare ground, a concrete pad, parked cars. The map still has houses there.
- Outlines are OpenStreetMap's, some 3 to 4 m out. A house with two roof colours gets one.
- Walls, trim, doors and windows are still made up by the kit's rules. No street-level photos were used.

## Consequences

- Every roof was looked at from above beside the aerial photo. What was put right by hand is in `tools/house-survey/corrections.mjs`.
- `tests/houseSurvey.test.ts` checks that the data file matches the readable lines.
