# 0108: Goertzen Hall remade from photos

## Context

Goertzen Hall was painted in an early batch from a rough block model. WSU's photos of it, an aerial view and the 2024 lidar survey show the real building. It is the Murrow College's brick hall in the middle of campus, just south of Thompson Hall and west of Jackson Hall, on ground that climbs about 5 m from its west side to its east side. After the Stephenson towers (decision 0107), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/goertzen_hall.py` builds the hall in Blender, square to the map, on the OpenStreetMap outline. It builds:
  - orange-red brick walls at the survey's height, about 14 m on the low west side, on a pale concrete foot that follows the ground;
  - three floors of dark-framed windows with stone sills, and a cast-stone band over the ground floor wherever that floor stands clear of the ground;
  - the west front from the photos: three floors of glass in grey frames between two brick piers, with its doors at the bottom, beside a brick corner with a tall slot of glass;
  - a glass entrance at the back of the court on the high east side, where the ground meets the second floor;
  - the stair bay on the north side with its own slot of glass;
  - a flat roof with a pale coping, three low skylight ridges running north and south where the survey shows them, and a small roof box;
  - four lamps by the doors.

  It's about 1,600 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: a brick block with its tall glass front facing west.
- The photos show the west front and one corner. The east entrance, the windows on the other sides and the skylights' glass are estimates.
