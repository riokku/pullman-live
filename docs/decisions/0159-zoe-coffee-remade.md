# 0159: Zoe Coffee and Kitchen remade

## Context

Zoe Coffee and Kitchen is a café in a single-storey building near East Main Street, where it meets Northeast Stadium Way. On the map the building was a plain box. Its OpenStreetMap outline is about 23 m by 14 m, turned about 42 degrees to the map, with its north-east end towards East Main Street and its parking lot along the north-west side. The aerial view shows:

- a white flat roof with a few units;
- a patio of tables under red umbrellas along the north-west side, near the street end;
- a small part standing out from the south-east side, like an entry porch.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how cafés like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/zoe_coffee.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - pale grey walls over a dark foot, up to a parapet round the white flat roof, with roof units and a coping;
  - big windows on the street end and the patio side, a glass door onto the patio, and warm wood panels;
  - a small entry porch on the south-east side;
  - a paved patio with four tables under red umbrellas along the north-west side;
  - ZOE COFFEE & KITCHEN in pale letters on a dark board facing East Main Street.

  It's about 780 triangles.
- **The sign lights up after dark.** It uses the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The café's own logo isn't copied.

## Consequences

- The building now reads as a café with its patio and name facing East Main Street, instead of a grey box.
- Without a photo, these are estimates: the colors, the heights, the doors and windows, the porch and the sign. If photos turn up, the script can be changed and run again.
