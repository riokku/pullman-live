# 0122: Student Recreation Center remade from photos

## Context

The Student Recreation Center, WSU's big gym on the north-east edge of campus, was painted in an early batch from a rough block model. The 2024 lidar survey, the aerial view and WSU's photos show the real building: red brick, with three gyms and the pool hall side by side under grey metal roofs that step up in a saw-tooth, a long wing to the east under the same kind of roof, and flat-roofed blocks to the west and south. After Webster Hall (decision 0121), it was the next landmark with good enough pictures to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/student_recreation_center.py` builds the building in Blender, square in its own frame and turned 27 degrees to sit on the OpenStreetMap outline. Its roofs are within about a metre of the survey nearly everywhere. It builds:
  - the gyms and the pool hall, each roof a cross-section read from the survey and run the length of the block: three saw-tooth steps about 21 m high, each with a band of glass facing south, and the pool hall's long roof falling to the south;
  - the long east wing, its roof peaking about 21 m up, with two steps of glass on its south side and a flat-roofed strip along that side;
  - the main entrance on the south front by the drop-off loop, a tall glass front under a white canopy;
  - the glass pavilion at the east end under a white roof that overhangs it, as the photos show;
  - the flat-roofed west block and its south wing, with a tall glass corner cut across the south-west, a door onto the brick plaza and one on the west side, and the low block between the gyms and the wing;
  - red brick walls on a concrete base with cast-stone copings, ribbons of windows high on the walls and rows of windows below, a plant room with louvres, roof units and eight lamps.

  It's about 2,500 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now reads as the real one from across campus: a long red-brick hall with its saw-tooth of grey roofs.
- The photos show the east pavilion, the south and east sides from a distance, and a side entrance. The doors, the windows on the north and west sides, the plant room's look and the main entrance's exact place are estimates from the aerial view and the survey.
