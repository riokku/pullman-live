# 0140: The Red Bento building remade

## Context

Red Bento, at 395 NE Stadium Way, is in a one-storey row of shops between Stadium Way and the houses up the hill behind it. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 52 m by 39 m, with two steps in the back wall. The ground rises about 5 m from the front to the back, so the back of the building is cut into the hill. The aerial view shows:

- a white flat roof, with seams between its sections and units dotted about;
- a grey band along the north-east side (onto the parking lot and Stadium Way) and the north-west side (onto the west lot), where cars park nose-in, as they do at a covered walk in front of shops.

Red Bento is the only business in the building that the map names. Its point is in the north corner. No photo of the building could be fetched from the sites this project can reach, so its look is read from the aerial view and from how strip shops like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/red_bento_strip.py` builds the building in Blender. Its walls follow the outline's eight sides, so it's built straight in the map's frame. It builds:
  - one storey, with the parapet at 6 m above the front walk;
  - six shops along the north-east front and four along the north-west side. Each has shop windows over a brick foot and a pair of glass doors, with tan piers between the shops;
  - a covered walk along both sides, turning the north corner. It has a concrete walk, posts, a pale ceiling with lights in it and a grey-blue metal mansard on top;
  - a sign board on the mansard over each shop. Red Bento's, in the north corner, is red, with RED BENTO in warm lit letters. The other shops' names aren't in the map, so their boards are left plain;
  - plain tan walls round the back and the south-east end, with downpipes. The south-east end has two back doors under small hoods and a loading door near its low end. The back has no doors, because the hill is up against it;
  - the white flat roof, with two seams and sixteen units, as in the aerial view.

  It's about 1,650 triangles.
- **The sign and the walk's lights come on after dark.** They use the map's lamp material. About a quarter of the shop windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136).

## Consequences

- The building now reads as a row of shops with a covered walk and Red Bento's sign, instead of a grey box.
- Without a photo, these are estimates: the colours, the number of shops and where their doors are, the mansard, Red Bento's sign and the doors at the back. If photos turn up, or other shops are added to the map, the script can be changed and run again.
