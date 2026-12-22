# 0179: Trees and bushes drawn a block at a time

## Context

Every tree and bush in town was sent to the graphics card each frame, and again for the sun's shadows, even those behind the camera. On a laptop they took about half of each frame.

## Decision

- **Blocks.** The far trees, bushes and creekside brush are drawn in 500 m blocks (`src/townTiles.ts`). three.js skips the blocks outside the view, and for shadows those outside the area the sun's shadows cover.
- **One list still.** Each kind keeps its one mesh with every plant, now in block order. The seasons and drive mode go on changing that mesh. It isn't drawn: each block draws its own stretch of the same numbers, without a copy.
- **The detailed trees near the camera** are copied from that list every frame already, and now only those in view are (`inView` in `src/treeDetail.ts`). In winter, bare trees up to 250 m out of view are kept, because the low sun throws their shadows into it.

## Consequences

- Drawn both ways at the same instant, close-up views match on every pixel, and a view of the whole town differs by fewer than 10 pixels.
- On a laptop, street views took about 30 to 40% less time a frame. With phone settings the gain was smaller, up to about 25%.
- There are a few hundred more things to draw one by one. Smaller blocks would skip more plants but add more of these.
- A new kind of plant should be put in order with `inTileOrder` and added to `TownTiles` in `main.ts`.
- The buildings are still one mesh, drawn whole. They're now the biggest cost.
- Tested in `tests/townTiles.test.ts`.
