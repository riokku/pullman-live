# 0110: Orton Hall remade from photos

## Context

Orton Hall was painted in an early batch from a rough block model. A detailed fan-built model of it shown in WSU's magazine, a photo of its sign, an aerial view and the 2024 lidar survey show the real building. It is the residence tower of 1964 on the south side of campus, just south of Southeast Olympia Avenue, with Rogers Hall to its west: a long white slab running north and south. After the Plant Biosciences Building (decision 0109), it was the next landmark with a good picture to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/orton_hall.py` builds the hall in Blender, square to the map, on the OpenStreetMap outline. It builds:
  - the slab at the survey's height, about 36 m: a tall ground floor and twelve floors of rooms above it;
  - a white concrete frame, with a white fin standing out between every column of windows, from the ground to just above the roof, and plain white end walls;
  - in every column, a window on each floor over a sloping cream panel, as the model shows;
  - on the west front, the lift and stair stack standing out a little, with wide white fins either side of a dark column of brown panels and glass up its middle;
  - the entrance under the stack, with a white canopy on two posts and ORTON HALL in white block letters on its dark edge;
  - the full-height stair tower at the south end with its slot of glass, and the low block at the north end;
  - the flat roof and the two-tier plant room where the survey shows it;
  - four lamps along the west walk.

  It's about 2,900 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: the tall white slab striped with fins and cream panels.
- The model shows the west front. The east front repeats its columns without the stack, and the canopy's words, the north block and the plant room's look are estimates.
