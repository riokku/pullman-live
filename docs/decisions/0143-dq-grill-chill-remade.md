# 0143: The DQ Grill & Chill remade

## Context

The DQ Grill & Chill at 1485 South Grand Avenue is a fast-food restaurant with a drive-thru lane around it. Its OpenStreetMap outline is a box of about 23 m by 10 m along Grand Avenue, with a small bump on its west side where the drive-thru window is. The aerial view shows a dark flat roof in two parts, the drive-thru lane looping round the building, a white box by the north end and small tables on a patio at the south end.

The first model was read from the aerial view alone, with beige walls over a brown stone foot, a red band and red signs. Written notes taken by hand from Street View pictures (close views of August 2018, and a September 2022 view from Grand Avenue showing it unchanged) now describe it:

- a stacked-stone tower at the corner with a tan flat cap, carrying the red oval sign with white DQ letters and an orange and blue swoosh;
- a black sign with an orange-gold border reading Grill & Chill in white, the & in red;
- tan stucco below, tan vertical ribbed panels above, and a band of orange-red stucco along the top;
- a dark navy canopy band with a bright blue edge over the windows;
- a long run of big glass storefront windows and a glass entry door;
- a flat roof hidden behind the parapet and the tower;
- black picnic tables on a patio in front.

## Decision

- **Matched to the notes.** `docs/painting/dq_grill_chill.py` keeps the true shape, the kitchen at the north end and the taller dining room at the south end, and builds:
  - tan stucco up past the window heads, tan ribbed panels above with their ribs picked out, and the orange-red band along the top of every wall;
  - the stacked-stone tower in the south-east corner, from the ground up to 7 m, standing a little proud of the walls, with a tan flat cap;
  - the red oval sign on the tower's Grand Avenue and patio faces, with a thin white rim, DQ in white and an orange and a blue swoosh under the letters;
  - the black Grill & Chill sign with its orange-gold border over the front windows and over the patio windows;
  - long runs of big windows on the dining room and the front of the kitchen, and the glass entry door on Grand Avenue beside the tower;
  - the navy canopy band with its blue edge over the windows and door, and over the drive-thru window;
  - three black picnic tables on the patio at the south end, in place of the tables with red umbrellas;
  - the drive-thru window, the menu board (now black), the back doors, the walk-in cooler and the units on the roof, as before.

  It's about 1,400 triangles.
- **The signs light up after dark** with the map's lamp material, each in its own colour: the red oval, the swooshes, the white letters and the red &.
- **Plain shapes and block letters**, as on the other built signs (decisions 0113, 0136). The red oval and the swooshes are simple generic shapes and the letters are the map's block capitals; the brand's own logo and script lettering are not copied.

## Consequences

- The restaurant now reads as the real one from Grand Avenue: the stone tower with the red oval sign, the tan walls with their orange-red top band, the navy canopy over the glass, and the black tables on the patio.
- Still estimates: the heights, where the entry door sits, how far the ribbed panels and canopy run round the back, and the number of tables.
