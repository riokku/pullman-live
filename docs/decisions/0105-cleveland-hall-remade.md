# 0105: Cleveland Hall remade from photos

## Context

Cleveland Hall was painted in an early batch from a rough block model, in tan brick. WSU's photo of it, an aerial view and the 2024 lidar survey show the real building. It is home to the College of Education, in the middle of campus just north of The Spark. It is a long hall of cream concrete under a deep pale green metal fascia with a warm orange edge. Its south front has deep sun-shade frames, a tall glass bay and a glass ground floor under a broad canopy. After Hulbert Hall (decision 0104), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/cleveland_hall.py` builds the hall in Blender, square in its own frame and turned about 2.9 degrees to sit on the OpenStreetMap outline. It builds:
  - the long block and its north wing at the survey's height, about 16 m: cream walls with punched windows, and the top floor's tall windows tucked in under the fascia between cream piers;
  - the fascia, sloping out over its orange edge and soffit, all round the roof;
  - on the south front: deep sun-shade frames with orange rails across the east half, a tall glass bay with white mullions in a cream frame in the middle, a plain west end with a few windows, and a glass ground floor under a broad canopy on columns;
  - the rounded green metal plant room on the roof where the survey shows it, and a few smaller roof units;
  - the low east wing with its stair tower, and lamps along the south walk.

  It's about 1,600 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: cream concrete under its green fascia, with the sun-shade frames and glass bay on its south front.
- The photo shows the south front. The north, east and west walls, the doors and the east wing are estimates.
