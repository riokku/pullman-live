# 0281: Harvest

## Context

The third errand (after 0279 and 0280). At harvest time the roads round Pullman have slow tractors on them, and a line of cars behind each one.

## Decision

- **The route** is Old Wawawai Road, from the last fields inside the map to a real barn (OpenStreetMap has it) at the edge of town: 1.3 km. The errand and the farmer are made up.
- **You look after tempers, not a load.** Cars catch up one by one. A driver waits about 20 seconds, then honks, and each honk costs one of ten smiles. Pull right off the road, either side, and the line goes by with a wave.
- **It's a trade:** stopping costs time, but a smile is worth ten points and a second only one.
- **These cars are the errand's own** (`src/drive/queue.ts`), kept apart from the town's traffic, so the line builds up the same way every time. They look the same and are solid. The town's own traffic still drives by too.
- **The camera sits higher and further back,** since the thing to watch is behind you.

## Consequences

- An errand now only needs something to look after (`Care` in `src/drive/errands.ts`): it says how many are left, how close the next is to going, and when one goes.
- Up to twelve more cars are drawn, and only during this errand.
