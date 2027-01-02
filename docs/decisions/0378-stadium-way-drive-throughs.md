# 0378: The drive-throughs on Stadium Way

## Context

McDonald's, Taco Bell and Jack in the Box on NE Stadium Way were among the plainest buildings left: small boxes on lawns, with no drive-through, no signs and hardly a window. Chris asked for plain, undeveloped spots like these to be finished.

## Decision

- **One script builds all three:** `docs/painting/fast_food.py`.
- **Measured from the 2024 lidar survey:** the walls, the roofs, the taller parts of the fronts, the awnings, the tall signs, and the two covers where you order at McDonald's. Their outlines are corrected in `src/buildingFixes.ts`; Taco Bell's had been about 2 m off.
- **Traced from the aerial photo:** the lanes, the lots, the curbs and the planting, in `src/sites/stadium-way-drive-throughs.ts`.
- **Guessed:** the doors, the windows, the wall colours, the order boards, the tables and the flower beds. We had no street photo.
- **Plain letters, no logos.** Each has its name and its usual colours. Taco Bell has a picture of a taco, not its bell.

## Consequences

- A street photo would let us correct the guesses, all in the script.
- The McDonald's on Bishop Boulevard is still the older, plainer model.
