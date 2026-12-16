# 0096: The Spark remade from photos

## Context

The Spark: Academic Innovation Hub was painted in an early batch from a rough block model. WSU's photos and the 2024 lidar survey show the real building, which opened in 2017 just south of Owen Science and Engineering Library, with Cleveland Hall to its north-west and Waller Way Mall passing its south-east corner. It is a tall teaching building of dark red brick, with its windows in tall bays that run up through the floors, dark panels between them and glass boxes standing out from the walls. Its main door, at the south-east corner, is a glass lobby under a deep dark canopy on a slim post, with a big glass bay above it. A lower block runs along its south side, a still lower wing fills its north-west corner, and a raised brick box with a band of high windows sits on its roof. After the PACCAR Environmental Technology Building (decision 0095), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/the_spark.py` builds the building in Blender. It stands about 3.9 degrees off north, so the script builds it square and turns it at the end, as PACCAR's does. It builds:
  - the brick walls of the main block, the lower south block and the north-west wing, each to its own height, with copings and flat roofs;
  - the tall window bays on every side, with dark panels at each floor and a mullion down the middle;
  - the south-east entrance: the glass lobby on both faces of the corner, the deep canopy with its dark edge, a lit ceiling and a slim post, and the glass bay above it;
  - the glass boxes standing out from the south and east walls, and the glass at the foot of the east side;
  - the north-east door under its own canopy;
  - the raised box on the roof with its band of high windows, the screen around the roof machinery and the low planter wall in front of the main door.

  It's about 2,200 triangles.
- **Heights from the survey.** The lidar shows each block's height: about 22 m for the main block, 16 m for the south block, 12 m for the north-west wing, 27 m for the raised box and 10 m for the canopies over the ground. The walls follow the OpenStreetMap outline, which matches the survey here.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time. The lamps under both canopies glow at night.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The building now has its real shape and heights: the brick blocks with their tall window bays, the glass entrance under its deep canopy and the raised box on the roof.
- The photos show the south and east sides. The window bays on the north and west sides, the raised box's band of high windows and the machinery screen are estimates.
