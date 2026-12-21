# 0139: Another Round Brewing remade

## Context

Another Round Brewing Company's building is a long commercial block on North Grand Avenue, across the street from Cougar Country (decision 0136). On the map it was a generic shop built in code. Its OpenStreetMap outline has six sides: a 54 m front along Grand Avenue, a 28 m end onto the parking lot, and a back wall with a step in it, so the south-west end is deeper. The aerial view shows a white flat roof with units and a long skylight, and a dark green band along the top of the back and the north-east end.

The look of the front comes from written notes on street-level photos (Street View, July 2025), taken in December 2026. No pictures were saved or committed. The notes describe:

- tan stucco walls divided by red brick pilasters with stepped brick caps, and a full red brick section at the north (right-hand) end with a soldier-course cornice and two small wall lamps;
- a flat roof behind a simple stucco parapet with a thin cornice line;
- big dark punched windows between the pilasters, about four bays for the brewery, with its door on the left, and three dark forest-green shed awnings, the right one wider;
- ANOTHER ROUND BREWING CO. in black serif capitals on a long white board with a thin black border, high on the stucco, LOCAL CRAFT BEER in white across the big right-hand window, and a round white badge on a left window;
- a small patio with black bistro tables, beds of red bark with purple-leaved shrubs, and a yellow FOR LEASE sign on posts.

## Decision

- **True shape, built from a script.** `docs/painting/another_round_brewing.py` builds the building in Blender. Its walls follow the outline's six sides, so it's built straight in the map's frame.
- **Matched to the notes.** The model has:
  - along Grand Avenue, eight stucco bays between brick pilasters, then the 9.6 m brick north end with its cornice and lamps;
  - the brewery in bays 3 to 6 from the south, with its door, awnings, sign board, window lettering and badge;
  - the lot end in five stucco bays to match;
  - the patio, the bark beds and shrubs, and the FOR LEASE sign in a bed further north;
  - on the back and the north-east end, back doors, a loading door and a few windows under the dark green metal band, and the white roof with its skylight and units, as in the aerial view.

  It's about 2,100 triangles.
- **Lights after dark.** The windows glow (a quarter stay dark, chosen with a fixed seed) and the two wall lamps light up. The sign board isn't lit.
- **Plain block letters** stand in for the sign's serif capitals, as on the other built signs (decision 0113).

## Consequences

- From Grand Avenue the building now reads as the real one: tan stucco and red brick, green awnings and the long white sign.
- Still guesses: which bays the brewery fills along the long front, the number of bays, the patio's place, the lot end, and the back.
