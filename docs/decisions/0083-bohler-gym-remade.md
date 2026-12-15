# 0083: Bohler Gym remade from photos

## Context

The Bohler Athletic Complex (Bohler Gym) was painted in batch 15 from a rough block model about 12 m tall: plain brick boxes with big glass panes and flat sand-coloured roofs. The 2024 lidar survey shows the real gym is about twice that height: the 1929 hall's roof is 22 to 23.5 m up. Its shape is also quite different: a long classical brick front with a stone base, a low west wing, and later additions on the north side, including a fan-shaped hall with a curved glass wall. After Martin Stadium (decision 0081) and Beasley Coliseum (decision 0082), Chris asked for Bohler next.

## Decision

- **True shape, built from a script.** `docs/painting/bohler_athletic_complex.py` builds the gym in Blender from its OpenStreetMap outline. Every roof height comes from the 2024 lidar survey, and the roof layout from the aerial photo. It builds:
  - the 1929 hall, with a pale stone base storey, two brick storeys, a stone cornice and an attic storey with small windows and a round window near each end;
  - the main entrance in the middle of the south side: three tall doors, a landing and steps, lamps, and a stone balcony with three pedimented windows above it, as in an old photo of the front;
  - stone medallions with a small Cougar head on the attic. These are carved stone shapes like the real ones, not WSU's logo;
  - the hall's roof: a low light grey gable between two dark flat strips with their vents, behind a parapet;
  - the lower west wing, the south-east corner pavilion and the low east strip;
  - the additions on the north: a brick band along the hall, a tall north-east block and the lower block wrapped round it, both with ribbon windows between concrete bands, and a door with a canopy facing the road;
  - the fan-shaped hall with its curved glass wall and a light grey roof that slopes down to the curve.

  It's about 4,700 triangles.
- **No picture of its own.** Everything uses the shared painted sheet, so the shared atlas, already nearly full, keeps its room for the other landmarks' pictures.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.

## Consequences

- Bohler now stands at its real height next to Hollingbery Field House and the Physical Education Building. From above, its roofs match the aerial photo.
- No photo of today's outside could be found, only old ones and inside shots. The window rhythm, the additions' ribbon windows, the fan's glass wall and the north door are estimates based on the aerial photo and the old photos.
