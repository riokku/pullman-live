# 0166: Green Nugget remade

## Context

Green Nugget is a shop on Southeast Bishop Boulevard, a short way north of Imported Car Service (decision 0165). On the map the building was a generic shop with a sign, built in code. Its OpenStreetMap outline is about 14.4 m by 12.3 m, square to the map, with Bishop Boulevard along its west side. The aerial view shows:

- a dark flat roof;
- a pale strip along the south side, like a concrete walk in front of a door;
- a big tree against the north side, and the parking lot to the east and south.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small shops like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/green_nugget.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - dark grey board walls with green trim over a stone foot, and a green band round the top;
  - the dark flat roof inside a low parapet with a pale coping, with two roof units;
  - the concrete walk along the south side, with the glass door under a green canopy on two posts, two lamps and two planters;
  - windows on all four sides and a back door on the parking side;
  - GREEN NUGGET in cream letters on green boards: a big one facing Bishop Boulevard and a smaller one over the door.

  It's about 650 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The shop's own logo isn't copied.

## Consequences

- The building now reads as a small shop with its name facing Bishop Boulevard, instead of a tan block with a sign.
- Without a photo, these are estimates: the colors, the heights, the doors and windows, the canopy and the signs. If photos turn up, the script can be changed and run again.
