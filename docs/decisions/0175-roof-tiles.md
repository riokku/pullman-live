# 0175: Roof tiles you can see

## Context

Chris named plain houses as a weak spot, and the painted harbour village he shared has roofs where you can pick out every tile. The storybook houses' roofs used the painted sheet's `shingle` tile, whose rows are 17 cm deep, about true to life. From the map they blurred into one flat colour, and close up they were soft and repeated every 2.4 m.

## Decision

- **Chunky, round-ended tiles.** Each is 60 cm wide and shows 50 cm below the row above, much bigger than real, so they read from the map. Rows are staggered, the ends catch the light, and each tile is a slightly different shade. A row of caps runs along the ridge, and moss creeps in here and there.
- **Drawn, not a picture.** The graphics card works them out in `src/roofTiles.ts` instead of reading the painted sheet, so they stay sharp up close, never repeat across a roof, and add nothing to download. Each house starts at a different place in the pattern.
- **Calm from afar.** Where a pixel covers more than about 40 cm of roof the tiles have melted into plain painted roof with soft weathered patches, so the far town doesn't shimmer.

## Consequences

- Every pitched roof on the storybook houses and apartment buildings changes. Their colours and shapes don't. Landmarks, shops and flat roofs are as they were.
- Snow still covers the tiles completely.
- The sheet's painted `shingle` tile is no longer shown on any roof. It stays on the sheet, because the tiles' order there is fixed.
- The caps follow level ridges only. The slanting edges where two hipped slopes meet have none.
- Real Pullman houses mostly have flat asphalt shingles. This is the storybook version.
- Tested in `tests/roofTiles.test.ts`: rows run down from the ridge on every kind of roof, and each house starts somewhere different.
