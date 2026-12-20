# 0167: Sella's remade

## Context

Sella's is a restaurant by East Main Street, east of the campus. On the map the building was a grey box with a sign, built in code. Its OpenStreetMap outline is about 21.8 m by 12.8 m, turned about 49 degrees to the map, with its long north-east side on the parking lot towards East Main Street. The lidar ground falls about 5 m across the outline, from the lot down to a grass bank on the south-west side, so the building is one storey tall on the lot and two storeys tall on the bank. The aerial view shows:

- a white flat roof with a dark green edge along the north-west end, and roof units near that end;
- the parking lot along the north-east side and the grass bank on the south-west.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline, the lidar ground and how restaurant buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/sellas.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - pale grey-beige walls with dark green trim over a stone foot that follows the slope down the two ends;
  - the white flat roof inside a parapet, with a dark green band round its edge and four roof units;
  - the front on the lot: a walk, glass doors between big windows under a long dark green awning, and two lamps;
  - the lower floor facing the bank, with windows and a door, a green band at the main floor and windows above it;
  - a flight of steps with a rail down the bank past the south-east end;
  - SELLA'S in cream letters on green boards, over the awning and on the north-west end.

  It's about 910 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The restaurant's own logo isn't copied.

## Consequences

- The building now reads as a restaurant with its name and awning facing the lot, sitting into the bank as the ground does, instead of a grey box.
- Without a photo, these are estimates: the colors, the heights, the lower floor, the doors and windows, the steps and the signs. If photos turn up, the script can be changed and run again.
