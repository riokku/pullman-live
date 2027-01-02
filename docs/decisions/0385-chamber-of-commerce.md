# 0385: The Chamber of Commerce and visitor center

## Context

The Pullman Chamber of Commerce, at North Grand Avenue and Whitman Street, is where the town welcomes visitors. Here it was a black box with plain windows. The map doesn't say what kind of building it is, so the town treated it as a home, with a gravel drive, parked cars, a fishing boat and a chalk hopscotch.

## Decision

- It's drawn by `docs/painting/pullman_chamber.py`. The walls and the flat roof, 3.3 m up, are measured from the 2024 lidar survey.
- The aerial photo shows a path from the corner to the door and beds round the front (`src/sites/chamber-of-commerce.ts`).
- `src/buildingFixes.ts` marks it as an office, so nothing from a home's yard is put there.

## Consequences

- It keeps its dark walls. The windows, wood, signs, banners, flowers, bench and town map are a guess. A street photo would let us correct them.
