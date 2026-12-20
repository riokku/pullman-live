# 0158: The Mang's Sushi and Lilly Bee's block remade

## Context

Mang's Sushi and Lilly Bee's share a single-storey shop block at 400 East Main Street, on the north side of the street with its back to the river. On the map it was a generic red brick block with a green awning and two signs, built in code. Its OpenStreetMap outline is about 36 m by 23 m. OpenStreetMap places Mang's Sushi in the west half and Lilly Bee's in the east half. The aerial view shows:

- a pale flat roof with several roof units inside a low parapet;
- a lower strip along the street side, like a canopy over the shop fronts.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how downtown shop blocks like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/mangs_lilly_bees.py` builds the block in Blender, in its own frame, turned to the map. It builds:
  - tan brick walls over a dark foot, with a stone band under the parapet round the flat roof and its units;
  - two shop fronts on East Main Street, each with wide windows and a glass door, under one long dark green canopy with lights underneath;
  - MANG'S SUSHI in cream letters on a red board over the west shop, and LILLY BEE'S in gold letters on a deep plum board over the east shop;
  - windows along the west side, and a plain back with two doors and a couple of small windows.

  It's about 740 triangles.
- **The signs and the canopy lights light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Neither shop's own logo is copied.

## Consequences

- This end of East Main Street now shows its two shops with their names, instead of a generic brick block.
- Without a photo, these are estimates: the colors, the height, the canopy, the windows and doors, and the signs. If photos turn up, the script can be changed and run again.
