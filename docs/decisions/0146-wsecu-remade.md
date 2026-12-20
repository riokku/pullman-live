# 0146: The WSECU building remade

## Context

WSECU, the credit union, has a branch on SE Brelsford Drive, just off Bishop Boulevard, in a long single-storey building with parking all round. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 43 m by 29 m and is made of three parts: a west block, a longer east block and a wing standing out to the south into the parking lot. The aerial view shows:

- a white flat roof with units;
- dark strips along the roof's north edges, like a sloping metal mansard in shade;
- a grey roof standing out from the north side of the east block, like a canopy over a door;
- pale walks along the south side and round the south wing.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view and from how small bank and office buildings like it are usually built. The map names only WSECU here, so the whole building is shown as WSECU's.

## Decision

- **True shape, built from a script.** `docs/painting/wsecu.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - tan walls over a darker stone foot, with rows of office windows on every side;
  - a sloping dark blue-grey metal mansard round the whole outline, its foot standing 1 m out from the walls at about 3.6 m and its top at the roof's edge at 5 m, mitred at every outside and inside corner;
  - the white flat roof with seven units;
  - the main entrance at the south end of the wing: glass doors in a wall of windows under a flat canopy on two posts, with WSECU on a blue board over it;
  - a second WSECU board on the east end, facing Brelsford Drive, and an ATM set into that end under a little canopy, its screen lit;
  - a glass door under a gabled canopy on four posts on the north side, a glass side door at the west block's south-east corner and a service door at its west end;
  - concrete walks by the doors.

  It's about 1,450 triangles.
- **The signs and the ATM's screen light up after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). WSECU's own logo isn't copied.

## Consequences

- The building now reads as a bank branch with a clear front door, its name facing the lot and Brelsford Drive, instead of a grey box.
- Without a photo, these are estimates: the colours, the mansard, where the doors, the canopies and the ATM are, and the signs. If photos turn up, the script can be changed and run again.
