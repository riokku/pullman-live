# 0153: The Domino's building remade

## Context

The Domino's pizza shop near campus stands on its own on Northeast Monroe Street, with parking to its north and south-west. On the map the building was a plain box. Its OpenStreetMap outline isn't square: it's a four-sided wedge about 15 m by 20 m, wide at the north end and coming to a blunt point at the south, with its east side along Monroe Street. The aerial view shows:

- a teal roof over the whole wedge, shaded like a low hip roof, with its edges standing out past the walls;
- parking along its north and south-west sides.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small takeout shops like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/dominos.py` builds the building in Blender, straight from the outline's four corners. It builds:
  - pale walls over a dark foot, with a blue trim line between them, up to 3 m;
  - a low teal metal hip roof over the whole wedge, with a short ridge along its length, eaves 0.6 m out, a pale soffit and a dark fascia;
  - the glass front door and windows on the north side, facing the parking lot, with a step and two lamps; windows along Monroe Street at the north end; and a plain back with a kitchen door;
  - DOMINO'S in white letters on blue boards, one facing the lot and one the street.

  It's about 410 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The company's logo isn't copied; the blue is a nod to its colors.

## Consequences

- The building now reads as a small takeout shop with its unusual wedge shape and teal roof, instead of a grey box.
- Without a photo, these are estimates: the wall colors, the heights, the doors and windows, and the signs. If photos turn up, the script can be changed and run again.
