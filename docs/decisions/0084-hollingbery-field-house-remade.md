# 0084: Hollingbery Field House remade from photos

## Context

Hollingbery Field House was painted in batch 13 from a rough block model about 14.6 m tall: a long brick box with one row of big windows and a low beige roof. The 2024 lidar survey shows the real field house is much taller: its eaves are about 17 m up and its ridge about 26 m. The aerial photo shows a grey roof with a long strip of skylights over the ridge and brick gable ends that rise above the roof. After Martin Stadium (decision 0081), Beasley Coliseum (decision 0082) and Bohler Gym (decision 0083), Chris asked for Hollingbery next.

## Decision

- **True shape, built from a script.** `docs/painting/hollingbery_field_house.py` builds the field house in Blender from its OpenStreetMap outline. The eave and ridge heights come from the 2024 lidar survey, and the skylight strip from the aerial photo. It builds:
  - the long hall under one big gable roof running north to south, with a fascia, a ridge cap and the strip of skylights along the ridge;
  - the long sides, as in a recent photo of the west side: 18 bays between brick piers with stone caps, two tall narrow windows in each bay on two tiers, a string course and a pale stone base;
  - the two gable ends, as in an old photo of the south end: the brick wall rising a little above the roof under stone coping, corner piers with caps, a tall group of five pointed windows with a stone surround, a stone roundel near the top, lower windows on each side, and double doors under a pointed stone arch with a step and two lamps.

  It's about 2,700 triangles.
- **No picture of its own.** Everything uses the shared painted sheet, so the shared atlas, already nearly full, keeps its room for the other landmarks' pictures.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.

## Consequences

- Hollingbery now stands at its real height between Bohler Gym and Martin Stadium, and from above its roof and skylight strip match the aerial photo.
- No recent photo of either gable end could be found. Both ends follow the old photo of the south end, and the window counts are estimates.
