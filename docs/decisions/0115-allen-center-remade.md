# 0115: Allen Center for Global Animal Health remade from photos

## Context

The Paul G. Allen Center for Global Animal Health was painted in an early batch from a rough block model. It is the College of Veterinary Medicine's research centre on the south-east of campus, by SE Olympia Avenue, with the Washington Animal Disease Diagnostic Laboratory (WADDL) joined to its south-west. WSU's photos of it, an aerial view and the 2024 lidar survey show the real building: tall orange-red brick blocks with narrow slits of glass, a glass bay over the north entrance and a glass box on the south. After Vogel Plant Sciences (decision 0114), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/allen_center.py` builds the building in Blender on the OpenStreetMap outline. Most of it is square to the map; the main laboratory wing is built along its own angle, about 22 degrees west of north, as the survey shows. It builds:
  - the main wing up to about 24 m, with a lower band along its west side at about 17 m and a low strip along its east side at about 6 m, as the survey shows;
  - WADDL's tall west block at about 21 m and the middle block at about 16 m behind it;
  - orange-red brick everywhere, with narrow full-height slits of glass on the tall blocks, singly or in pairs, and rows of windows on the lower parts;
  - the four-floor north front block at about 17 m, with a glass bay over its entrance, glass doors and a dark canopy carrying PAUL G. ALLEN CENTER FOR GLOBAL ANIMAL HEALTH in silver block letters, as the photo shows;
  - a glass link where the front block meets the main wing;
  - WADDL's glass box facing Olympia Avenue, about 17 m tall, with a white edge, standing over a set-back glass lobby with a brick pier and slim columns;
  - the low wing beside it at about 6 m, with tall windows, and its grey-panelled upper part at about 10 m with a band of glass;
  - a plant room and white exhaust stacks on the main wing's roof, roof units on the lower blocks, a dark canopy over the east door, six lamps and the crimson ALLEN CENTER sign by the north walk, its words reading upwards as in the photo.

  It's about 3,600 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters are built from small flat shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: tall slit-windowed brick blocks, the glass entrance bay with its named canopy, and WADDL's glass box.
- The photos show the north entrance, the north-west corner and a drawing of the south front. The east side, the courtyard walls, the window rows on the lower parts and the roof plant are estimates.
