# 0141: The Minh's Restaurant building remade

## Context

Minh's Restaurant, at 1235 NW Stadium Way, is in a one-storey row of shops on the corner of its parking lot and Stadium Way, just south of Pizza Hut. On the map it was a plain 4.4 m box. Its OpenStreetMap outline has nine sides:

- about 45 m along the parking lot (south-west) and 40 m along Stadium Way (south-east);
- a jagged north side, cut into the hill behind it.

The ground falls about 2 m along the parking-lot side, and rises about 4 m to the back. The aerial view shows a white flat roof in sections, with units dotted about.

Minh's is the only business in the building that the map names. Its point is near the south corner. No photo of the building could be fetched from the sites this project can reach, so its look is read from the aerial view and from how strip shops like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/minhs_restaurant.py` builds the building in Blender. Its walls follow the outline's nine sides, so it's built straight in the map's frame. It builds:
  - one storey under one flat roof, with the parapet 6.1 m above the lowest ground, at the south corner;
  - five shops along the parking lot and three along Stadium Way. Each shop's floor sits just above the ground in front of it, so the shops step down the slope. Each has shop windows over a brick foot, glass doors, and a dark metal awning;
  - a dark band along the top of the walls, with a sign board over each shop. Minh's has red boards with lit letters: MINH'S RESTAURANT on the parking lot and MINH'S on Stadium Way, where its windows wrap round the corner. The other shops' names aren't in the map, so their boards are left plain;
  - plain pale walls round the back, with downpipes and two back doors on the north-east end, where the ground is low enough. The hill comes up against the rest of the back;
  - the white flat roof, with two seams and ten units, as in the aerial view.

  It's about 1,400 triangles.
- **The signs light up after dark.** Their letters use the map's lamp material. About a quarter of the shop windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with an apostrophe added.

## Consequences

- The building now reads as a row of shops stepping down its lot, with Minh's sign on the corner, instead of a grey box.
- Without a photo, these are estimates: the colours, the number of shops and where their doors are, the awnings, Minh's signs and the back doors. If photos turn up, or other shops are added to the map, the script can be changed and run again.
