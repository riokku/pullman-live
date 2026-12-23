# 0211: Tidy street crossings

## Context

At East Main and Spring Street there was a stub of curb, a sliver of grass and stray triangles of pavement in the middle of the crosswalks. A look through the whole town found four causes, all in how streets drawn as separate strips meet:

- Small gaps between a slip lane and the streets it joins were left as lawn, with bits of curb and sidewalk in them.
- Where one stretch of a street meets the next at an angle, both ends were cut square, leaving a bite of grass on the outside of the bend and a break in its curb.
- Curbs were only checked for a crossing street every 4 m, and never against their own street, so some ran across the road and most stopped short of the corner.
- Wide streets are lifted over folds in the ground, but the paint on them wasn't, so about a quarter of it was hidden and some crosswalks showed only as pale triangles.

## Decision

- Every closed-in gap of up to about 45 m², and a few larger ones, was looked at in aerial photos (Esri World Imagery, looked at and never copied). `src/crossingIslands.ts` lists the ones that are really road, which are filled with asphalt, and the raised concrete islands really there, traced from the photos: East Main and Spring, Main and Grand, the Northwood Drive roundabout (brick-red) and a small round one off Stadium Way.
- `src/streetJoins.ts` turns the ends of two stretches to face each other round the bend, so the asphalt, curb, sidewalk and paint carry on round it. Only the drawing uses this; the map data, traffic and routes are unchanged.
- Curbs are cut exactly at the edge of the street that crosses them, and on the inside of their own street's sharp bends.
- Paint is laid on the asphalt as drawn.
- `tests/crossingIslands.test.ts` searches the whole town for these scraps, and fails if new map data brings one nobody has checked.

## Consequences

- Unchecked gaps went from 15 to none (two known ones stay green), bitten bends from 224 to 22, and places where a curb runs across a street from 18 to 5. What's left of the last is mostly the thin point of a strip between two halves of a street.
- The islands are right to within about half a metre. The one at Spring Street is about a metre short on its east side, to keep the made-up traffic off it.
- Corners where two streets cross are still square; real ones are rounded.
- People still walk at street level, so their feet sink a little into the islands.
