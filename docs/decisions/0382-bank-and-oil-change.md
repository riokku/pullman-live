# 0382: Washington Trust Bank and Jiffy Lube

## Context

Washington Trust Bank and Jiffy Lube, on SE Bishop Boulevard, were plain boxes with a few windows. The lots round them, and round the row of shops between them, were mostly grass.

## Decision

- Both are drawn by `docs/painting/fast_food.py`, which already draws places you drive up to (decision 0378).
- **Measured from the 2024 lidar survey:** the walls, the bank's taller entrance, the cover over its drive-up lanes, and the rooftop machines.
- **From the map:** three lanes under the bank's cover, and three that run straight through Jiffy Lube. So the bank has three teller lanes, and Jiffy Lube has three bays with a door at each end.
- **From the aerial photo:** the lots, the parking rows and the planted islands, for the shops between them too (`src/sites/bishop-bank-and-oil-change.ts`).

## Consequences

- You can drive the bank's lanes. Jiffy Lube's doors stay shut.
- Doors, windows, colors, the flag, signs and small things are a guess. A street photo would let us correct them.
