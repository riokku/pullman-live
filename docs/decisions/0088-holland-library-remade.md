# 0088: Holland Library remade from photos

## Context

Holland Library was painted in batch 7 from a rough block model: a plain four-storey brick box with rows of square windows and an empty flat roof. The 2024 lidar survey and photos show the real building differs in several ways. Its long east and west sides have bands of wide windows between cream piers, with brick at each end and a deep brick band along the top. Its roof carries a big brick block in the middle (about 27 m), a stair block on the east edge (about 25 m) and raised strips that cross the roof (about 22 m). A low granite entrance with glass doors runs along its south side. After Bryan Hall (decision 0087), Chris picked Holland Library next.

## Decision

- **True shape, built from a script.** `docs/painting/holland_library.py` builds the library in Blender from its OpenStreetMap outline, which lines up with the lidar survey here. The library stands about 3.2 degrees off north, so the script builds it square and turns it at the end, as Bryan Hall's does. It builds:
  - the long east and west sides: three floors of wide windows with white mullions, between cream piers and over cream panels, with brick at each end and a deep brick band along the top;
  - the short north and south ends in brick, with rows of white-framed windows;
  - the main roof at about 20 m over the lowest ground, with the brick blocks and raised strips on it, as the survey and the aerial photo show;
  - the low granite entrance along the south side, with its three glass fronts (the middle one with the doors) and the glass roof between it and the library.

  It's about 2,400 triangles.
- **The entrance belongs to this model.** The granite entrance isn't in OpenStreetMap, as Holland or Terrell Library or as a building of its own, so it is built here, just outside Holland's outline, where the survey shows it.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The library now has its real height, roof and long window bands, and the main entrance to the two libraries is on the map.
- Terrell Library's model still covers the lower part of Holland's east side, as its plaza does in real life.
- The relief statue of a reader on Holland's brick wall is left out.
- No clear photo of the west or north sides was found. They're estimates from an old postcard, the aerial photo and the survey: the west side like the east, and the north end like the south.
