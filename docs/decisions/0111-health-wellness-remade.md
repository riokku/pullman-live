# 0111: WSU Health & Wellness Services remade from photos

## Context

WSU Health & Wellness Services, where Cougar Health Services sees students, was painted in an early batch from a rough block model. WSU's photos of its two east entrances, an aerial view and the 2024 lidar survey show the real building. It stands on Northeast Stadium Way between The Spark and Stephenson North, on ground that climbs about 5 m from south to north. After Orton Hall (decision 0110), it was the next landmark with good pictures to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/wsu_health_wellness.py` builds the building in Blender, square to the map, on the OpenStreetMap outline. It builds:
  - the main block at the survey's height, about 16 m, with three floors of windows where the ground is low and fewer where it climbs;
  - red brick walls, with brick piers standing out between the columns of windows, the windows set in dark frames over stone sills, and a brick band under the parapet;
  - on the east side, a recess with glass doors and two entrances, as the photos show: NORTH, a short grey canopy over the doors beside a tall WSU crimson column, and SOUTH, a long grey canopy reaching over the drive on two crimson columns, each named in crimson block letters on its white face;
  - the lower block on the west side, with its own small entrance under a canopy on two crimson columns;
  - the low wing at the north-east corner;
  - the flat roofs and the white louvred plant room where the survey shows it;
  - two lamps by the drive, kept clear of the signs.

  It's about 3,100 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters are built from small shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: brick with piers, and its two crimson-columned entrances on the east.
- The photos show the east entrances. The west and north sides, the west entrance and the plant room's look are estimates from the aerial view and the survey.
