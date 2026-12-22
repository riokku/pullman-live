# 0180: Buildings drawn a block at a time

## Context

The town's buildings are one mesh of about two million triangles, so all of them were drawn every frame, and again for the sun's shadows. Once the trees and bushes were drawn in blocks (decision 0179), they were the biggest cost.

## Decision

- **Blocks that share the mesh.** `drawInBlocks` (`src/buildingBlocks.ts`) makes a mesh for each 250 m block. It uses the whole mesh's own numbers and only lists which triangles are its own, so the buildings aren't copied. three.js then skips the blocks out of view.
- **The whole mesh stays** for tapping, highlighting and `ranges`, but is no longer drawn.
- **The same drawing order.** Each block lists its triangles in the order the whole mesh drew them. In another order, about 1% of the pixels in the town view changed, where two surfaces nearly touch.
- **After the landmarks.** They change the mesh, so the split waits until they're in (or have failed to load). Until then the whole mesh is drawn.

## Consequences

- Drawn both ways at the same instant, five views matched on every pixel: street, winter, night, campus and the whole town.
- On a laptop, frames took about 10 to 25% less time. With phone settings it was about 25 to 40%.
- The split takes about 0.3 s once on a slow laptop, and its lists take about 25 MB of memory.
- Anything that changes the buildings' mesh after the split must split it again.
- Tested in `tests/buildingBlocks.test.ts`.
