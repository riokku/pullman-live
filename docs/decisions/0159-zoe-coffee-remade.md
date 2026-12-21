# 0159: Zoe Coffee and Kitchen remade

## Context

Zoe Coffee and Kitchen is a café at 1005 East Main Street, on the south side of the street at the east end of town, beside a Texaco fuel stop. On the map the building was a plain box. Its OpenStreetMap outline is about 23 m by 14 m, turned about 42 degrees to the map, with its north-east end towards East Main Street, a patio along its north-west side and a drive lane round it.

An earlier version of this model had to guess its look from the aerial view. Since then, written street-level notes were taken by hand from Street View pictures of July 2025 (from the parking lot) and 2022 (the drive-through side), in December 2026. They say:

- a white fascia band runs across the top, with stained wood boards set upright below it and a concrete foot; the flat roof has a thin orange trim strip along its top edge;
- a row of large windows runs across the front, framed in red, with a red OPEN neon in one;
- a dark charcoal canopy band runs along the front under the white fascia, with black gooseneck barn lamps arching over the fascia;
- a round dark charcoal badge sits high on the fascia, with ZOE in white block letters and small white lettering running round the ring;
- a pole sign by the road has a red box on top carrying the same badge, over a full-colour LED screen;
- the front patio has planters and red-and-white umbrellas;
- the drive-through side has a deep flat canopy on round white posts, with a grey wall and a red bollard under it.

## Decision

- **Matched to the notes, built from a script.** `docs/painting/zoe_coffee.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the concrete foot, the stained upright boards with dark joints, the white fascia band and the thin orange strip along the top, round a white flat roof with its units;
  - the red-framed windows on the end facing East Main Street and on the patio side, with a glass door onto the patio and the red OPEN sign in a window;
  - the charcoal canopy band along both, with nine black barn lamps arching over the fascia;
  - the round ZOE badge high on the fascia of the end facing East Main Street;
  - the pole sign by East Main Street: a red box with the badge on both faces, over a screen lit in blue and orange;
  - the patio with three planters and four tables under red-and-white umbrellas;
  - the drive-through canopy on the south-east side: a deep white top on two round white posts, over a grey wall with the drive-through window and a red bollard.

  It's about 1,460 triangles.
- **Lit after dark.** The badge's letters, the OPEN sign, the barn lamps, the screen and the lights under the drive-through canopy use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The small lettering round the badge's ring is shown as a plain white ring, and the café's own logo isn't copied.

## Consequences

- The building now reads as the real café: wood and white with red-framed windows, its badge and pole sign facing East Main Street, the patio beside it and the drive-through canopy at the side.
- Some things are still guesses: the heights, which faces count as the front (the model treats the street end and the patio side as the front), the sides the notes don't describe, how deep the drive-through canopy is, where exactly the pole sign stands, and what its screen shows. If new pictures turn up, the script can be changed and run again.
