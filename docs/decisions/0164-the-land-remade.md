# 0164: The Land remade

## Context

The Land is a bar on Northeast Merman Drive, at the east end of the row with Tin Tan Tacos and Cougs Corner Mart, north of campus. On the map the building was a plain box. Its OpenStreetMap outline is about 25 m by 19 m, turned about 35 degrees to the map, with its front end facing Merman Drive. The aerial view shows:

- a white flat roof in two parts, with units;
- a dark green edge along the north-west end, like a band round the top;
- a concrete patio in front of the end facing Merman Drive, and the parking lot along the north-east side.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how bars like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/the_land.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - warm grey board walls over a dark stone foot, with dark green trim, up to a parapet round the white flat roof, with a seam between its two parts, roof units and a coping;
  - a dark green band round the top on all four sides;
  - double glass doors between big windows on the front, with two lamps, a side door and windows on the parking side, and a back door;
  - the concrete patio in front, with two picnic tables;
  - THE LAND in warm gold letters on dark wooden boards, one over the front doors and one over the side door.

  It's about 820 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The bar's own logo isn't copied.

## Consequences

- The building now reads as a neighborhood bar with its patio and name facing Merman Drive, instead of a plain box.
- Without a photo, these are estimates: the colors, the heights, the doors and windows, the patio tables and the signs. If photos turn up, the script can be changed and run again.
