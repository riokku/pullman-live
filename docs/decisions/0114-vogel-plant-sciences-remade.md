# 0114: Vogel Plant Sciences remade from photos

## Context

Vogel Plant Sciences was painted in an early batch from a rough block model. It is the long laboratory on the east side of campus, just west of Johnson Hall. WSU calls it the Vogel Plant Biosciences Building. WSU's photo of it, an aerial view and the 2024 lidar survey show the real building. Its look was first built by mistake for the Plant Biosciences Building (decision 0109), whose name is close; this record puts that look on the right building.

## Decision

- **True shape, built from a script.** `docs/painting/vogel_plant_sciences.py` builds the building in Blender, square to the map, on the OpenStreetMap outline:
  - five floors under a flat roof at about 20.6 m, as the survey shows, about 80 m long from north to south;
  - on its long east and west sides, from the photo: an orange-red brick ground floor with tall windows, brick piers up three floors, and between each pair, silver panels with three tall strips of glass and white ledges at each floor, and a glass entrance in the middle of the west side;
  - a silver top floor with tall windows all the way round, and paired windows in the brick on the short sides;
  - on the roof: a louvred screen round the plant up to about 24.6 m, a silver plant room behind it up to about 26.2 m, a row of four big white exhaust stacks with cone-shaped tops up to about 29 m, three slim stacks at the north end and the small siren mast from the photo;
  - a glass stair tower on its south end, up to about 24.5 m, and a low entrance on its north-east corner, about 5.8 m tall;
  - four lamps along the west side.

  It's about 3,100 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: the brick and silver lab with its louvred roof screen and big white stacks.
- The photo shows one long side. The other long side copies it; the short ends, the stair tower, the north-east entrance and the lamps are estimates.
