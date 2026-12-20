# 0139: Another Round Brewing remade

## Context

Another Round Brewing Company's building is a long commercial block on North Grand Avenue, across the street from Cougar Country (decision 0136). On the map it was a plain 8 m box. Its OpenStreetMap outline has six sides: a 54 m front along Grand Avenue, a 28 m end onto the parking lot, and a back wall with a step in it, so the south-west end is deeper. The aerial view shows:

- a white flat roof, with units dotted about and a long skylight near the front;
- along the Grand Avenue front and the lot end, a row of piers with deep window bays between them;
- a dark green band along the top of the back and the north-east end.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view and from how shop blocks like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/another_round_brewing.py` builds the building in Blender. Its walls follow the outline's six sides, so it's built straight in the map's frame. It builds:
  - one tall storey: the parapet is at 7 m;
  - along Grand Avenue (12 bays) and the lot end (6 bays):
    - cream piers standing proud of the wall, with tall shop windows over a brick foot between them, and transoms above;
    - a cream cornice and coping;
    - glass doors in three of the bays;
  - the brewery's entrance under a green canopy, with a dark green board above it and ANOTHER ROUND BREWING in warm letters;
  - on the back and the north-east end, back doors, a loading door and a few windows, under a dark green metal band that slopes out from the parapet;
  - the white flat roof, with the long skylight and nine units, as in the aerial view.

  It's about 1,700 triangles.
- **The sign lights up after dark.** The letters use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136).

## Consequences

- The building now reads as a busy shop block on Grand Avenue, with the brewery's sign over its door, instead of a grey box.
- Without a photo, these are estimates: the colours, which bay the brewery's door is in, the sign, and the doors on the back. Other businesses may share the building, but only the brewery is mapped, so only its sign is shown.
