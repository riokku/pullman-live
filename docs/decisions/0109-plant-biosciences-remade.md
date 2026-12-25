# 0109: Plant Biosciences Building remade from photos

## Context

The Plant Biosciences Building was painted in an early batch from a rough block model. It is WSU's Plant Sciences Building, opened in 2020, on the east side of campus north of Johnson Hall, joined at its north-west corner to the Biotechnology/Life Sciences Building. WSU's photos of it, its design drawings and the 2024 lidar survey show the real building. After Goertzen Hall (decision 0108), it was the next landmark with good photos to rebuild.

WSU's photos of its older neighbour by Stadium Way, the Vogel Plant BioSciences Building, have a similar name. That one, with its silver panels and louvred plant room, is a different landmark and gets its own rebuild.

## Decision

Built a second time in December 2026, when the architects' photos (about 2021) and the aerial view showed that parts of the first version were guesses: its windows in pairs, its stair tower and its north side were wrong.

- **True shape, built from a script.** `docs/painting/plant_biosciences.py` builds it on the OpenStreetMap outline with the lidar survey's heights, about 2,100 triangles:
  - a long bar along the south side in rosy brown brick, its roof at 20.4 m, with wide windows at the west, slim ones past the glass bay and narrow slits along the east half, and a notch where the grey metal plant room is set back;
  - its west end held out over a glass lobby: dark navy panels, two rows of glass with braces behind them, eight silver fins, and a dark ceiling with slim lamps;
  - a glass bay on the south side that stops above the ground, with a terrace on top;
  - a lower north wing (15.9 m) with seventeen bays of windows, a pale plant room and three silver flues in a rack.
- **The ground outside** (`src/sites/plant-biosciences.ts`): the paved terrace with its benches and planters, the walk and lamps along the south side, and the street and yard past the grass.
- **Checked against photos.** Pictures from the same spots as the architects' photos of the west end, the south-west corner and the north side were set beside them until they matched.

## Consequences

- The windows of the east end, the small roof units and the yard's exact edges are still estimates. The town's trees come from the lidar survey, so the young street trees in the photos are missing.
- Some windows stay dark at night, chosen with a fixed seed.
