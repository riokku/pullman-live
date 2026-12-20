# 0163: Tin Tan Tacos remade

## Context

Tin Tan Tacos is a restaurant on Northeast Merman Drive, between Cougs Corner Mart and The Land, north of campus. On the map the building was a generic brick shop with a sign, built in code. Its OpenStreetMap outline is about 19 m by 15 m, turned about 37 degrees to the map, with its front on the parking lot facing Merman Drive. The aerial view shows:

- a grey flat roof with a few units;
- red-orange walls, with orange patches along the front and the south-west end, like awnings over windows;
- a small part standing out from the front, left of its middle, like an entry porch.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how restaurant buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/tin_tan_tacos.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - red-orange brick walls over a stone foot, with dark green trim, up to a parapet round the grey flat roof, with roof units and a coping;
  - the entry porch standing out from the front, with glass doors, a step and two lamps;
  - windows under sloping orange awnings along the front and the south-west end, where the aerial view shows orange;
  - plain back and north-east walls with service doors;
  - TIN TAN TACOS in warm cream letters on green boards, one on the porch and one along the front.

  It's about 730 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The restaurant's own logo isn't copied.

## Consequences

- The building now reads as a taco restaurant with its brick walls, orange awnings and name on the front, instead of a generic shop.
- Without a photo, these are estimates: the colors, the heights, the doors and windows, the awnings and the signs. If photos turn up, the script can be changed and run again.
