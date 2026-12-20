# 0168: Chase bank remade

## Context

The Chase bank stands between North Grand Avenue and Northwest Davis Way, north of downtown. On the map the building was a red brick shop with an awning and a sign, built in code. Its OpenStreetMap outline is about 22.4 m by 15.4 m, turned about 31 degrees to the map, with its south-east end facing North Grand Avenue, its long north-east side on the parking lot and its south-west side on a lawn. The aerial view shows:

- a dark grey flat roof with a pale rim all round, like a parapet with a light coping;
- a few small units on the roof;
- the parking lot along the north-east side, with something small standing by the wall near the east corner, like a cash machine.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small bank branches like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/chase_bank.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - tan brick walls over a dark stone foot, with a pale band under the parapet;
  - the dark grey flat roof inside a parapet with a pale coping, with three roof units;
  - glass front doors with a window over them on the end facing North Grand Avenue, under a pale canopy on two posts, with a walk and two lamps;
  - tall windows on every side, a glass side door on the parking side and a back door on the north-west end;
  - a cash machine under a small canopy on the parking side, with a screen that glows;
  - CHASE in white letters on dark blue boards, one over the canopy and one on the parking side.

  It's about 740 triangles.
- **The signs and the cash machine's screen light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The bank's own logo isn't copied.

## Consequences

- The building now reads as a bank branch with its name facing North Grand Avenue and the parking lot, instead of a generic shop.
- Without a photo, these are estimates: the colors, the heights, the doors and windows, the canopy, the cash machine and the signs. If photos turn up, the script can be changed and run again.
