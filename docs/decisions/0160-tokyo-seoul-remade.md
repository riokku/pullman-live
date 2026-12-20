# 0160: Tokyo Seoul's building remade

## Context

Tokyo Seoul is a restaurant in a long building by East Main Street, with Southeast Latah Street behind it. On the map the building was a plain box. Its OpenStreetMap outline is about 35 m by 14 m, turned about 13 degrees to the map, with its north end towards East Main Street. The ground falls about 3 m from the small parking lot on its east side to the big lot on its west. The aerial view shows:

- a long brown roof over most of the building;
- a lower part at the south end under a white flat roof with units, like a kitchen;
- a long shadow off the north end, so the building stands fairly tall above the low ground.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how restaurant buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/tokyo_seoul.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the long hall under a brown shingle roof, hipped at both ends, with a soffit and a dark fascia;
  - the lower kitchen at the south end, under a white flat roof inside a parapet, with roof units and a back door;
  - warm beige walls with dark brown trim over a stone foot. On the low west side the foot grows tall, up to the floor, so the building sits level on the slope;
  - the glass front door on the east side under a red canopy on two posts, with steps and two lamps, and windows along both long sides and the north end;
  - TOKYO SEOUL in white letters on a red board on the north end, facing the street, and on a smaller board over the canopy.

  It's about 850 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The restaurant's own logo isn't copied.

## Consequences

- The building now reads as a restaurant with its brown roof, red canopy and name facing the street, instead of a plain box.
- Without a photo, these are estimates: the colors, the heights, the roof's shape, the doors and windows, and the signs. If photos turn up, the script can be changed and run again.
