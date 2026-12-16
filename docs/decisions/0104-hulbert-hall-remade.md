# 0104: Hulbert Hall remade from photos

## Context

Hulbert Hall was painted in an early batch from a rough block model. WSU's photo of it, an aerial view and the 2024 lidar survey show the real building. It is home to the College of Agricultural, Human, and Natural Resource Sciences, on the east side of campus, just north of where Northeast Lincoln Drive meets Northeast Wilson Road. It is a six-storey block of brown precast concrete, with deep bands round every floor and long ribbons of windows between them. After Northside Residence Hall (decision 0103), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/hulbert_hall.py` builds the hall in Blender, straight in the map's frame on the OpenStreetMap outline. It builds:
  - six storeys up to the survey's roof at about 19 m: brown bands standing proud round every floor, wrapping the corners, with ribbons of windows split by thin dark mullions between them, and a thicker band at the top;
  - the ground floor set back behind square columns on the south and west sides, where the ground falls away, and solid brown walls on the north and east sides, where it rises;
  - doors in the set-back glass and on the north side;
  - the flat roof with the tall plant room the survey shows, its louvres and a few smaller units;
  - broad steps between low walls beside the west side, with a handrail;
  - the crimson HULBERT HALL sign by the south door, in WSU crimson from the brand site, and lamps along the south walk.

  It's about 2,000 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The sign's letters are built shapes, not painted on, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: the brown banded block with its ribbon windows, floating on its columns over the south walk.
- The photo shows the south-west corner. The north and east walls, the doors and the steps are estimates.
