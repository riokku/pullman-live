# 0149: The Coug and Insomnia Cookies remade

## Context

The Coug is the bar on NE Colorado Street at B Street, near campus. Insomnia Cookies is the late-night cookie shop next door, in a separate building. On the map both were plain boxes. Their OpenStreetMap outlines are about 15.5 m by 10 m (The Coug) and 8 m by 10 m (Insomnia Cookies), side by side along Colorado Street, on ground that rises about 3 m from the street to the back. The aerial view shows:

- over The Coug, a grey pitched roof with two pale Vs facing the street, the valleys where two smaller gables meet the main roof;
- a red patch at its south-west corner and cluttered ground along its front, like an awning over a front patio;
- over Insomnia Cookies, a dark flat roof.

No photo of either building could be fetched from the sites this project can reach. Their look is read from the aerial view, the outlines and how small bars and shops like these are usually built.

## Decision

- **True shapes, built from two scripts.** `docs/painting/the_coug.py` and `docs/painting/insomnia_cookies.py` build the buildings in Blender, each in its own frame, turned to the map, as two landmarks.
- **The Coug:**
  - a grey shingle roof with its ridge along the street and two smaller gables facing the street, with white trim;
  - crimson board walls over a concrete foot, set into the slope, with the bar's windows under each gable and its door between them;
  - THE COUG on a black board in the west gable, and a white vent in the east one;
  - a wooden deck along the front over the falling ground, with steps down to the sidewalk in front of the door, a railing, picnic tables and a red awning over its west end.

  It's about 860 triangles.
- **Insomnia Cookies:**
  - white-painted brick walls up to a low parapet round a dark flat roof with two units;
  - the shop front: windows either side of a glass door under a blue awning, with INSOMNIA COOKIES in two lines on a dark blue board above, and a concrete step;
  - plain walls where it stands against its neighbours, and a back door.

  It's about 360 triangles.
- **The signs and the door lamps light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Neither business's logo is copied. Crimson is a nod to the Cougars; it and Insomnia's blue are guesses.

## Consequences

- The corner of Colorado and B now reads as a college bar with its patio and a cookie shop beside it, instead of two grey boxes.
- Without photos, these are estimates: the colours, the gables, the deck, the doors and windows, and the signs. If photos turn up, the scripts can be changed and run again.
