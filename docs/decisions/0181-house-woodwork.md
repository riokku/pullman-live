# 0181: Solid woodwork on the houses near you

## Context

The storybook houses (decision 0012) had their windows and doors painted flat on the walls, with no corner boards or gable trim, so up close they looked plain. The low eaves also came down over the tops of nearly every house's windows and front door. Building solid trim into all 6,600 houses and apartment buildings would add millions of triangles to the town's largest mesh.

## Decision

- **Only near the camera.** `HouseTrimLayer` (`src/houseTrim.ts`) puts solid woodwork on the houses within 110 m of the camera on computers and 80 m on phones. Farther off, the flat windows and doors are still there, in the same colours.
- **One box.** Window frames, sills, glazing bars, shutter rails, door panels, door hoods, corner boards, the board round the foot of the walls and the gable timbers are all one box, stretched and drawn many times. The nearest houses get theirs first, up to a fixed number of boards.
- **Laid out by the house kit.** `buildHouse` records where each window, door, wall and gable is, so the woodwork always fits its house.
- **Under the eaves.** Houses' windows and doors now stop short of the roof's overhang, and ground-floor sills are 12 cm lower.

## Consequences

- With and without it, a street view took the same time to draw to within 1 ms, on a laptop and with phone settings. Laying it out takes about 1 ms, each time the camera has moved 6 m.
- Windows behind garage doors lose their woodwork (`makeRoomFor`). Anything else put on a house's wall must stand clear of it or do the same.
- A hood goes only over a door with bare wall above it (49 houses); most eaves are too low.
- Shops, offices and the hand-made landmarks don't have it.
- Tested in `tests/houseTrim.test.ts`.
