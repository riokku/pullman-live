# 0124: College Avenue Steam Plant remade from photos

## Context

The College Avenue Steam Plant, the old coal-fired heart of campus beside the railway at the foot of College Avenue, was painted in an early batch from a rough block model only 8 m tall. The 2024 lidar survey and the aerial view show its real plan and heights, including a chimney nearly 47 m tall, and a WSU photo taken from the railway crossing to its south-west shows how it looks: red-brick halls with tall many-paned windows, a tall cream-clad boiler house with stepped end walls, a round dark-tiled coal silo on a red steel stand, and a white chimney behind. After Todd Hall (decision 0123), it was the next landmark with enough to go on.

## Decision

- **True shape, built from a script.** `docs/painting/college_avenue_steam_plant.py` builds the building in Blender, square in its own frame and turned 3.7 degrees to sit on the OpenStreetMap outline. Its roofs are within about a metre of the survey nearly everywhere. It builds:
  - the two-storey ranges to the north, at about 11 and 13 m;
  - the boiler halls: a 16 m hall across the middle, the 22 m hall behind it, and the blocks between it and the boiler house;
  - the cream-clad boiler house at the south-west corner, brick up to its first band, its east and west end walls stepped up over a low hidden roof;
  - the lower brick wing to the south-east;
  - red brick walls on a concrete base with pale concrete copings, and tall steel windows with glazing bars, kept above the lower halls built against each wall;
  - the round tile coal silo on its red steel stand and brick foot, with its cone, head house and red conveyor, and red pipes up the hall beside it;
  - the white chimney on its base at the south-east corner, with dark bands and a dark cap, and the square brick stack in the middle;
  - doors, roof units and four lamps.

  It's about 2,800 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The steam plant now stands out over that end of campus as it does in real life, with its chimney and silo seen from far off.
- Only the south-west corner is seen in a photo. The north ranges, the east side, the doors, the number of windows on each wall and the roof units are estimates from the aerial view and the survey. The square stack in the middle is read from the survey and the aerial view; no photo shows it.
