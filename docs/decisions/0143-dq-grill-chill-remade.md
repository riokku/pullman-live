# 0143: The DQ Grill & Chill remade

## Context

The DQ Grill & Chill at 1485 South Grand Avenue is a fast-food restaurant with a drive-thru lane around it. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is a box of about 23 m by 10 m along Grand Avenue, with a small bump on its west side where the drive-thru window is. The aerial view shows:

- a dark flat roof in two parts behind a pale parapet, with the south part a little bigger;
- the drive-thru lane looping round the building;
- a white box by the north end;
- small tables on a patio at the south end.

No photo of the restaurant could be fetched from the sites this project can reach. Its look is read from the aerial view and from how restaurants of this kind are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/dq_grill_chill.py` builds the restaurant in Blender, in its own frame along its length, turned to the map. It builds:
  - the kitchen at the north end, with its parapet at 5 m, and the dining room at the south end, a little taller at 5.5 m. Both have beige walls over a brown stone foot;
  - the dining room's big windows and glass doors onto Grand Avenue and the patio, with a red band round it;
  - a taller corner tower, 7 m high, at the south-east corner, with DQ in white letters on a red top on its Grand Avenue and patio faces;
  - GRILL & CHILL on a red board over the front windows;
  - the drive-thru window under a red canopy on the west bump, and a menu board on two posts beside the lane, facing the cars;
  - back doors on the kitchen, a white walk-in cooler against the north end (the white box in the aerial view), and units on the roofs;
  - a concrete patio at the south end, with three tables under red umbrellas.

  It's about 800 triangles.
- **The signs and the menu board light up after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with a Q and an & added. The brand's own logo isn't copied; DQ is written in the same block letters as every other sign.

## Consequences

- The restaurant now reads as a DQ, with its red sign, patio and drive-thru, instead of a grey box.
- Without a photo, these are estimates: the colours, the tower, the signs, the windows and doors, and the patio's tables. If photos turn up, the script can be changed and run again.
