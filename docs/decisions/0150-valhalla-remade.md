# 0150: Valhalla Bar & Grill remade

## Context

Valhalla Bar & Grill is a bar and restaurant on NE Colorado Street at C Street, a block east of The Coug. On the map its building was a plain box. Its OpenStreetMap outline is about 11 m along Colorado Street by 24 m along C Street, on ground that rises about 1.5 m from the front to the back. The aerial view shows:

- a pale flat roof with a few units, inside a darker edge like a parapet;
- a dark red strip along the front on Colorado Street, like an awning;
- parking along the C Street side.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small bar buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/valhalla.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - red-brown brick walls over a concrete foot, up to a parapet with a pale stone coping round the flat roof and its three units;
  - a stepped false front over the middle of the street side;
  - the bar's front on Colorado Street: dark wooden shop windows either side of a pair of glass doors, with a concrete step and a lamp either side, under a long dark red awning;
  - VALHALLA in big gold letters on a black board above the awning, and BAR & GRILL on a smaller board in the false front;
  - windows along the bar's side on C Street, a small kitchen window and a side door, a plain wall against the neighbour to the east, and a back door.

  It's about 570 triangles.
- **The signs and the lamps light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The bar's own logo isn't copied.

## Consequences

- The corner of Colorado and C now reads as a bar with its name over the door, instead of a grey box.
- Without a photo, these are estimates: the brick, the awning's colour, the false front, the doors and windows, and the signs. If photos turn up, the script can be changed and run again.
