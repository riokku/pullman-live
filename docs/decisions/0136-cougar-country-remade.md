# 0136: Cougar Country remade

## Context

Cougar Country Drive In has stood on North Grand Avenue since 1973. It's a local landmark, known for its Cub Burger and its milkshakes, but on the map it was a generic shop built in code. OpenStreetMap's outline is a rectangle of about 18.7 × 16.1 m, turned about 48 degrees so its long front faces Grand Avenue. The aerial view shows a flat white roof with units on it, a red edge on the south-west side, and the shadow of a tall pole sign between the building and the street.

The look comes from written notes on street-level photos (Street View, July 2025), taken in December 2026. No pictures were saved or committed. The notes describe:

- pale cream painted concrete-block walls, with square block piers between the windows;
- a flat top with a deep sloping skirt of bright red standing-seam metal all round, which carries on at the south end as a flat drive-up canopy on thin grey posts over the order and pick-up lane, with a CLEARANCE 8'-0" board;
- a row of about six large dark windows on the north half of the front, a single glass door near the middle, and more glass under the canopy;
- a pole sign at the south-west corner of the lot: a tall, narrow red box leaning back, with a white border, a gold cougar's head in a roundel on top, "Cougar Country" in cream script, DRIVE IN in cream capitals, and an electronic message screen below, on one dark grey steel pole;
- two white sandwich boards with red tops, a red wooden fence screen at the south end and a small white shed at the north end.

## Decision

- **True shape, built from a script.** `docs/painting/cougar_country.py` builds the drive-in in Blender, square in its own frame and turned onto the outline. The shop fills the outline's north-east part. The drive-up canopy fills its last 3.4 m at the south-west end, where the aerial view shows the red edge.
- **Matched to the notes.** It has:
  - cream block walls with piers;
  - the red metal skirt, its seams running down the slope, rising to 4.5 m over the flat roof and its units;
  - the six front windows and the single glass door, with a small crimson team roundel on the glass;
  - under the canopy, the order windows with a pick-up shelf, a lit menu board and a staff door;
  - the canopy itself, 2.5 m clear, on three thin grey posts, with the CLEARANCE board on its front edge;
  - the leaning pole sign with its gold roundel, cream letters and message screen;
  - the sandwich boards, the fence screen and the shed.

  It's about 1,400 triangles.
- **The sign lights up after dark.** The sign's letters, the message screen and the menu board use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Lettering in our own shapes.** The letters are square block capitals with a slight wobble, standing in for the real sign's script. The cougar's head is a simple shape of our own, not the real artwork.

## Consequences

- From Grand Avenue the drive-in now reads as the real one: long and low, cream walls, a red roof and its tall red sign.
- Still guesses: the exact count and spacing of the windows, which way the lane runs under the canopy, the menu board's place, the back and north-east walls (the notes only describe the front and the canopy), and where the fence and shed stand.
