# 0157: Bristol Bay Flooring remade

## Context

Bristol Bay Flooring is a flooring shop just east of South Grand Avenue, with its parking lot on the west and the hillside rising behind it. On the map it was a generic grey shop with an awning and a sign, built in code. Its OpenStreetMap outline is about 30 m by 12 m, turned about 9 degrees to the map. The aerial view shows:

- a white roof with a clear ridge line along its length, like a metal gable roof;
- the parking lot along its west side;
- the ground climbing behind its east side.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how metal shop buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/bristol_bay_flooring.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - pale blue-grey ribbed metal walls over a concrete foot under a pale cream metal gable roof, with a navy band under the eaves;
  - on the west side, facing the lot: the showroom at the south end, with glass doors, a step, two lamps and wide windows, and a pale roll-up loading door towards the north end with a lamp over it;
  - windows on the south end, a back door on the north end, and a plain back against the hill;
  - BRISTOL BAY FLOORING in white letters on a navy board along the west side.

  It's about 470 triangles.
- **The sign and the lamps light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The shop's own logo isn't copied.

## Consequences

- The building now reads as a shop with a showroom and a loading door, instead of a generic shop.
- Without a photo, these are estimates: the wall color, the heights, the doors and windows, and the sign. If photos turn up, the script can be changed and run again.
