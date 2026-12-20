# 0136: Cougar Country remade

## Context

Cougar Country Drive-In has stood on North Grand Avenue since 1973. It's a local landmark, known for its Cub Burger and its milkshakes, but on the map it was a plain 6.5 m box. OpenStreetMap's outline is a square of about 18.7 × 16.1 m, turned about 48 degrees so its long front faces Grand Avenue. The aerial view shows:

- a flat white roof with a row of units across its middle;
- a red sloped band round the top edge, clearly red on the south-west and south-east sides;
- the shadow of a tall pole sign between the building and the street;
- parking on the north-east and south-west sides.

No photo of the drive-in could be fetched from the sites this project can reach, so its look is read from the aerial view and from how drive-ins of its age are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/cougar_country.py` builds the drive-in in Blender, square in its own frame and turned onto the outline. It builds:
  - single-storey walls about 3 m high: cream over a red-brown brick foot;
  - the dining room's big windows along the Grand Avenue front, and a small kitchen window;
  - glass doors under a crimson canopy on the south-west (lot) side, and a run of windows;
  - the drive-thru window on the north-east side, with a shelf, a crimson canopy and a lit menu board out in the lane;
  - the kitchen's red back door and a vent on the south-east side;
  - the red shingled mansard band all round, rising to 4.6 m, over the flat white roof with its five units and the kitchen's exhaust hood, as in the aerial view;
  - a cream COUGAR COUNTRY board over the front;
  - the pole sign where its shadow falls, facing up and down Grand Avenue: COUGAR COUNTRY in cream letters on a crimson box, and DRIVE IN on a cream board under it.

  It's about 1,000 triangles.
- **The sign lights up after dark.** The sign's letters, the DRIVE IN board, the name board and the menu board use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **No picture of its own.** The letters are square block capitals built as shapes, as on the Public Safety Building's sign (decision 0113).

## Consequences

- From Grand Avenue the drive-in now reads as a small, friendly roadside burger place with its tall sign, instead of a grey box.
- Without a photo, the wall colours, the brick foot, where the doors and drive-thru window are, and the sign's lettering and colours are estimates. If Chris has a photo, or the drive-in differs, the script is quick to change.
