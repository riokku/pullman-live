# 0151: Thai Ginger's building remade

## Context

Thai Ginger Restaurant & Bar is in a large single-storey building on the east side of South Grand Avenue. On the map the building was a plain box. Its OpenStreetMap outline is about 33 m by 28 m, turned about 33 degrees to the map, with one end facing Grand Avenue. The aerial view shows:

- a pale flat roof with a few units;
- a lower part in its northern corner, with its own parapet showing as a dark outline;
- two red patches, one on each long side near the Grand Avenue end, like awnings over doors.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how restaurant buildings like it are usually built. The map names only Thai Ginger here, so the whole building is shown as Thai Ginger's.

## Decision

- **True shape, built from a script.** `docs/painting/thai_ginger.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the main block, an L shape, with walls up to a 6.6 m parapet, and the lower wing in its northern corner up to 4.4 m, each with a pale flat roof, roof units and a coping;
  - warm tan stucco walls over a darker foot, with a terracotta trim line and a terracotta band under the main parapet;
  - on the end facing Grand Avenue, THAI GINGER in big gold letters and RESTAURANT & BAR under it, on a red board, over a row of windows;
  - the two entrances where the aerial view shows the red patches: glass doors under red awnings on posts, with concrete steps, one on the south side and one on the wing's north side;
  - windows along the dining rooms, a few on the north side, a plain far end and a back door.

  It's about 1,000 triangles.
- **The sign lights up after dark.** It uses the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The restaurant's own logo isn't copied.

## Consequences

- The building now reads as a restaurant with its name facing Grand Avenue and clear front doors, instead of a grey box.
- Without a photo, these are estimates: the colours, the heights, the doors, windows and awnings, and the sign. If photos turn up, the script can be changed and run again.
