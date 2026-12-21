# 0155: Heritage Auto Repair remade

## Context

Heritage Auto Repair is a garage just off South Grand Avenue, with its parking lot on the west and north. On the map it was a generic red brick shop with an awning and a sign, built in code. Its OpenStreetMap outline is an L about 21 m by 26 m, turned about 10 degrees to the map: a long block with a shorter block along the north half of its west side. The aerial view shows:

- a grey roof over the long block, with a faint ridge along its length, like a low metal gable roof;
- a paler tan roof over the shorter block, flat and a little lower;
- something wide at the long block's south end, like large doors.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small repair garages are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/heritage_auto_repair.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the workshop: pale ribbed metal walls over a concrete foot under a low grey metal gable roof, with two pale grey roll-up doors at its south end, one on its west side, a few small windows and lamps over the doors;
  - the wing: grey-beige walls under a flat roof with a coping, holding the office, with glass doors, windows, a step and two lamps facing the lot;
  - HERITAGE AUTO REPAIR in cream letters on a dark blue board over the office.

  It's about 620 triangles.
- **The sign and the lamps light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The garage's own logo, if it has one, isn't copied.

## Consequences

- The building now reads as a working garage with its big doors and office, instead of a generic brick shop.
- Without a photo, these are estimates: the colors, the heights, the roll-up doors, the windows and the sign. If photos turn up, the script can be changed and run again.
