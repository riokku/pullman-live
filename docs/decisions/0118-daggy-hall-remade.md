# 0118: Daggy Hall remade from photos

## Context

Daggy Hall was painted in an early batch from a rough block model. WSU's photo of it, an aerial view and the 2024 lidar survey show the real building. It is the home of WSU's theatre and dance, on the hillside on the west of campus between Carpenter Hall and the Math Learning Annex. It is not one block but a cluster of orange-red brick blocks stepping up the slope round the tall stage tower of its theatre, under low roofs on deep eaves. After Wilson-Short Hall (decision 0117), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/daggy_hall.py` builds the hall in Blender, square in its own frame and turned 2.8 degrees to sit on the OpenStreetMap outline. It builds:
  - eighteen overlapping brick blocks traced from the aerial view, each with its own roof: every sloped side rises inwards from its eave at its own pitch, and the roof is the lowest of them, so blocks that overlap meet in real valleys. The eaves and pitches were fitted to the survey, and the finished roofs are within about a metre of it nearly everywhere;
  - the flat-topped stage tower, about 33 m up, in plain brick with two cream bands, a coping and units on its roof;
  - hipped and lean-to roofs of dark grey shingles on deep eaves, with a dark edge, wooden soffits and rafter ends showing under them, as in the photo;
  - a cream concrete band round the blocks two floors under the eaves, with cream piers and tall slots of glass below it and rows of plain dark windows above it, and more rows down the hill where the ground falls away;
  - glass doors under small concrete canopies on the east and west, and lamps.

  It's about 3,800 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: brick blocks under deep shingled eaves, climbing the hill to the stage tower.
- The photo shows the south-west block. The other walls, the doors and the window rows are estimates, and a small sunken light well on the north roof is left out.
