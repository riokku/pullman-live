# 0085: Football Operations Building remade from photos

## Context

The Football Operations Building was painted in batch 15 from a rough block model: a plain three-storey brick box with rows of square windows and a low flat roof on top. The 2024 lidar survey shows the real building is taller: its main roof is about 24 m above the field and a narrower strip along its middle rises to about 30 m. Photos taken from Martin Stadium's field show its east side is quite different too: brick piers and glass at the bottom, cream panels with pairs of windows above, and a brick tower with a big white Cougar head at the north-east corner. After Martin Stadium, Beasley Coliseum, Bohler Gym and Hollingbery Field House (decisions 0081 to 0084), Chris asked for this building next, and asked for the Cougar head to be painted.

## Decision

- **True shape, built from a script.** `docs/painting/football_operations_building.py` builds the building in Blender from its OpenStreetMap outline. The roof heights come from the 2024 lidar survey. Its roofs sit about 4 m south and 1 m east of the outline, so they are moved to match the outline. It builds:
  - the field side: brick piers with tall glass between them at the bottom, three floors of cream panels with pairs of windows, a long glass room on the first floor up, a grey cornice and the small camera box on the roof's edge;
  - the brick tower at the north-east corner, with the Cougar head high on its field side and doors with lamps on its north side;
  - the west side over the practice field: tall brick piers two floors high with glass between them, grey panels with wide windows above, and a deep grey roof cap that wraps round to the north;
  - the north front: a glass wall over the doors and their canopy, and the dark grey "nose" where the tall middle strip comes down to the ground;
  - the south side, like the field side, and the tall middle strip along the roof, in dark grey panels with a row of high windows.

  It's about 1,600 triangles.
- **A small picture of its own, for the logo.** `docs/painting/football_operations_building_picture.py` paints a 1024 × 128 strip: the Cougar head in white on a patch of brick drawn in the colour the shared brick has on the map, so the patch sits into the tower's wall. It follows WSU's brand guide and uses WSU's own Cougar head. Everything else uses the shared painted sheet.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.

## Consequences

- The building now stands at its real height at the west end of Martin Stadium, and the Cougar head faces the field as it does in real life.
- With this strip, the shared atlas holds 3,968 of its 4,096 rows. Only one more strip this size fits before every landmark picture gets a little smaller.
- No photo of the south side or the whole west side could be found. Those sides, the window counts and the tall strip's windows are estimates based on the aerial photo, one photo of the north-west corner and the photos from the field.
