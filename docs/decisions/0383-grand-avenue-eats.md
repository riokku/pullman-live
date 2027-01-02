# 0383: Pizza Hut, Golden Teriyaki and Starbucks on Grand Avenue

## Context

These three on Grand Avenue were plain boxes, mostly on grass. The church between Pizza Hut and Golden Teriyaki was drawn as a three-floor brick block.

## Decision

- All three are drawn by `docs/painting/fast_food.py`, like the other places you drive up to (decision 0378).
- **Measured from the 2024 lidar survey:** the walls and every roof. Pizza Hut has the chain's old raised roof, 2.2 m high over sloping eaves, and a low kitchen on the end. Golden Teriyaki's roof slopes down all round. Starbucks has taller walls at its door, its patio end and its pick-up window.
- **From the aerial photo:** the lots, lanes and walks (`src/sites/grand-avenue-eats.ts`).
- **The church** has one floor, 4.5 m high in the survey, so `src/buildingFixes.ts` corrects it.

## Consequences

- Golden Teriyaki keeps the brick and teal it already had. Its lanterns, and the doors, windows, colors and signs of all three, are a guess. A street photo would let us correct them.
- Starbucks' lane is clear to drive all the way round.
