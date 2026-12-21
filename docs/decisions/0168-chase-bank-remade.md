# 0168: Chase bank remade

## Context

The Chase bank stands between North Grand Avenue and Northwest Davis Way, north of downtown. On the map it was a red brick shop with an awning and a sign, built in code. Its OpenStreetMap outline is about 22.4 m by 15.4 m, turned about 31 degrees to the map. Its south-east end faces North Grand Avenue, its long north-east side is on the parking lot and its south-west side is on a lawn.

No photo could be fetched from the sites this project can reach. A first version was read from the aerial view alone and given a flat roof. Since then, written street-level notes were taken by hand from Street View pictures of August 2025 (December 2026). They describe:

- tan-brown brick walls, with grey ribbed metal panels round the entrance;
- a dark grey shingled hip roof with two steep, pointed gables facing Grand Avenue, their thick off-white stucco fascias sweeping down and kicking outward at the bottom like wings, with deep overhangs;
- tall gridded glass filling the left-hand gable end, and the glass entry doors and a walk-up cash machine with a small blue canopy under the right-hand one;
- CHASE in royal-blue capitals on a grey ribbed panel inside the right-hand gable;
- punched windows along the sides, a bed of white river rock along the front, parking to the north-east and no pole sign.

## Decision

- **True shape, built from a script, matched to the notes.** `docs/painting/chase_bank.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - tan-brown brick walls over a darker brick foot;
  - the shingled hip roof with its overhang, and the two pointed front gables reaching 1.8 m out over the front, with off-white fascias that kick out at their outer feet;
  - the left gable end in gridded glass from near the ground right up into its point;
  - under the right gable: glass doors with a window over them between grey ribbed panels, a cash machine with a dark panel, a screen and CHASE in white, under a small blue canopy, and two lamps;
  - CHASE in royal blue on the grey ribbed panel in the right gable's point;
  - punched windows on the sides, a glass side door on the parking side, a back door on the north-west end, and a white rock bed along the front.

  It's about 910 triangles.
- **The signs and the cash machine's screen light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The bank's octagon logo isn't copied.

## Consequences

- From Grand Avenue the bank now has its real face: the twin pointed gables, the glass gable and the name over the doors.
- Still estimates: the exact heights and pitches, the number of side windows, the back of the building and the blue of the letters. If the notes change, the script can be changed and run again.
