# 0109: Plant Biosciences Building remade from photos

## Context

The Plant Biosciences Building was painted in an early batch from a rough block model. It is WSU's Plant Sciences Building, opened in 2020, on the east side of campus north of where Johnson Hall stood, joined at its north-west corner to the Biotechnology/Life Sciences Building. WSU's photos of it, its design drawings and the 2024 lidar survey show the real building. After Goertzen Hall (decision 0108), it was the next landmark with good photos to rebuild.

WSU's photos of its older neighbour by Stadium Way, the Vogel Plant BioSciences Building, have a similar name. That one, with its silver panels and louvred plant room, is a different landmark and gets its own rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/plant_biosciences.py` builds the building in Blender, square to the map, on the OpenStreetMap outline. The survey shows three parts, and it builds all of them:
  - a long bar along the south side, about 97 m long, with its roof at about 20.4 m: brown-red brick on a pale concrete foot, shallow piers every three bays, and tall windows in pairs on every floor;
  - at its west end, a brick box with big windows in threes, held up a floor above the ground over a glass lobby, with a pale soffit under it, slim columns at its corners, and dark blue fins standing out from the glass across its west face, each turned a little, as the photo shows;
  - a glass stair tower on the south front, beside the box, standing a little above the roof;
  - a lower wing on the north-east side, with its roof at about 15.6 m, in the same brick and windows;
  - a plant room and white exhaust stacks on the wing's roof, two taller stacks and three units on the bar's roof, and four lamps along the south front.

  It's about 2,500 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: the long brown brick lab with its finned box over a glass lobby and its glass stair.
- The photos show the south and west fronts. The north walls, the wing's windows, the roof plant and the link to the Biotechnology/Life Sciences Building are estimates.
