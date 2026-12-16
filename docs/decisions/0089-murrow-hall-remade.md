# 0089: Murrow Hall remade from photos

## Context

Murrow Hall was painted in batch 5 from a rough block model: a long brick box with rows of plain windows, a hipped roof and two round towers on its east side. The 2024 lidar survey and photos of its east front show the real building differs in several ways. It was built in 1898–1900 as Science Hall, in red-orange brick, with three floors over a raised basement, grey stone bands at the sills and a deep white cornice under the eaves. Its low hipped roof of grey shingles has its eaves at about 13.8 m over the lowest ground and its ridge at about 17.5 m. Each round tower has a cone roof. Between the towers, a centre block stands a little forward under its own hipped roof, with two groups of three tall windows, round-headed on the top floor, and a door with steps on each side of it. A flat-roofed wing joins it to Jackson Hall on the west, and a glass lean-to greenhouse stands against its south end. After Holland Library (decision 0088), Chris picked Murrow Hall next.

## Decision

- **True shape, built from a script.** `docs/painting/murrow_hall.py` builds the hall in Blender from its OpenStreetMap outline. The hall stands about 2.2 degrees off north, so the script builds it square and turns it at the end, as Bryan Hall's does. It builds:
  - the brick walls with their stone foot, the two stone bands and the white cornice, and tall white-framed windows floor over floor, with basement windows where the ground leaves room;
  - the east front: the centre block with its two groups of three windows, and a door on each side of it, up a flight of concrete steps with handrails;
  - the two round towers, five windows around each on every floor, under cone roofs with small finials;
  - the long hipped roof, the centre block's own hipped roof and two brick chimneys;
  - the wing to Jackson Hall, with a flat roof and three skylights;
  - the greenhouse against the south end: green glass on a low brick wall, with dark glazing bars.

  It's about 3,500 triangles.
- **The outline, not the survey, places it.** Here the survey sits about 2 m south of the OpenStreetMap outline. The model keeps to the outline, which is where the map seats it, and takes only heights from the survey.
- **The greenhouse belongs to this model.** It isn't in OpenStreetMap as a building of its own, so it is built here, against the south end, where the survey shows it.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The hall now has its real height and roof, its towers' cone roofs, the centre block and the steps up to its doors, and its greenhouse.
- No clear photo of the west, north or south sides was found. Their windows follow the east front's floors and spacing. The wing's windows and the greenhouse's details are estimates from the aerial photo and the survey.
