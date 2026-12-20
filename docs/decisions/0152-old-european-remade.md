# 0152: Old European's building remade

## Context

Old European, a breakfast restaurant, is in a single-storey building on South Grand Avenue. On the map the building was a plain box. Its OpenStreetMap outline is about 17.5 m by 18.5 m, turned about 32 degrees to the map, with one side facing Grand Avenue and one facing its parking lot. The aerial view shows:

- a white flat roof with a few units;
- a red band along the two sides facing Grand Avenue and the parking lot, like a sloping mansard roof edge;
- plain edges on the other two sides.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how restaurant buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/old_european.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - cream walls over a stone foot, with a dark wooden trim line, up to a parapet round the white flat roof, with roof units and a coping;
  - a sloping red mansard along the Grand Avenue and parking sides, where the aerial view shows red, mitred at their corner, with a dark fascia;
  - windows along both front sides, the glass front door on the parking side with a step and two lamps, and a plain back with a kitchen door;
  - OLD EUROPEAN in cream letters on dark green boards standing on the mansard, one facing the street and one the lot.

  It's about 730 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The restaurant's own logo isn't copied.

## Consequences

- The building now reads as a restaurant with its red roof edge and name facing Grand Avenue, instead of a grey box.
- Without a photo, these are estimates: the colours, the heights, the doors and windows, and the signs. If photos turn up, the script can be changed and run again.
