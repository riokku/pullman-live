# 0161: Sunset Mart remade

## Context

Sunset Mart is a convenience store on Southeast Bishop Boulevard, beside the Bill Chipman Palouse Trail. On the map the building was a plain box. Its OpenStreetMap outline has seven sides, about 21 m by 15 m, turned about 31 degrees to the map: its east corner is cut off to face Bishop Boulevard, and it's a little wider along the parking side. The aerial view shows:

- a dark flat roof with a few units;
- a green edge round the roof on every side but the back, like a sloping mansard;
- the light-colored cut corner facing the boulevard, and parking along the north-east side.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how convenience stores like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/sunset_mart.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - tan walls over a dark foot, with dark green trim, on all seven sides of the outline;
  - a sloping green mansard on every side but the back, where the aerial view shows green, mitred at its corners, with a dark fascia, round the dark flat roof and its units;
  - the glass front doors in the cut corner facing Bishop Boulevard, with windows either side, a step, two lamps and two bollards;
  - big shop windows along the parking side, and plain back and end walls with service doors;
  - SUNSET MART in cream letters on orange boards standing on the mansard, one facing the boulevard and one the parking.

  It's about 690 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The store's own logo isn't copied.

## Consequences

- The building now reads as a corner store with its green roof edge and name facing the boulevard, instead of a plain box.
- Without a photo, these are estimates: the wall colors, the heights, the doors and windows, and the signs. If photos turn up, the script can be changed and run again.
