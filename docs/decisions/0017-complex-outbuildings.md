# 0017: Apartment complexes finished: unlabelled buildings, carports, canopies and storage units

## Context

After the apartment buildings (decision 0013), the complexes still had plain blocks in them. About 30 of their buildings are only tagged "building" in the map data (Maple Valley, Riverview, Annex Apartments and others), so the kit skipped them. The 61 carports were drawn as solid boxes, though they are open roofs on posts. And two self-storage yards (Terre View Storage among the complexes off NE Terre View Drive, and the yard south of Old Wawawai Road on the west side) were rows of plain boxes. Satellite photos were checked for each to see what is really there.

## Decision

- **Unlabelled complex buildings** become storybook apartment buildings: any building tagged only "building" (no shop pin, not a landmark, not in a storage yard or a storybook neighbourhood) within 25 m of a storybook apartment building, or with "apartment" in its name. A building found that way leads on to its own neighbours for up to three rounds, so a whole complex is found but it can't spread across town; garages and sheds (under 120 m²) don't lead on. Those under 120 m², or named as an office, maintenance shop, laundry, club or garage, get one floor.
- **Carports** (`src/outbuildingKit.ts`): a ribbed metal roof with a low ridge, 2.4 m up, on a post for each 3 m parking space along both long sides. Roofs are white, pale grey or the greens and teal of the complexes' carports.
- **Canopies** (buildings tagged `roof`, such as a filling station's): a flat roof with a deep painted edge, on posts down the middle.
- **Storage units**: unlabelled buildings inside the two storage yards (drawn as outlines in `STORAGE_YARDS`) are low painted walls with a ribbed roll-up door every 3 m along both long sides, under a ribbed metal roof: white or pale grey at Terre View, with some teal in the west yard, as in photos.
- Everything is painted with the shared sheet like the houses, so there is no extra download.

## Consequences

- The complexes read as complexes: buildings of flats, their carports and garages, no plain boxes.
- About 90 more buildings are built by kits; a carport costs about 100–200 triangles.
- The storage yards are drawn by hand: a new storage yard needs its outline added.
- Garages under 120 m² near apartments are built as one-floor storybook buildings, with windows and a door, not garage doors.
