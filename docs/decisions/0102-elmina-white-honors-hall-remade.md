# 0102: Elmina White Honors Hall remade from photos

## Context

Elmina White Honors Hall was painted in an early batch from a rough block model. WSU's photo of its west front, an aerial view and the 2024 lidar survey show the real building. It is a cross of red-brick Georgian wings. A tall wing runs north to south, with its eaves at about 16 m over the lowest ground, under a dark slate roof lined with white dormers. A cross wing runs west to east. Its west end is a storey lower, under a steep roof that ends in a pediment over the west front: a white cornice, a brick gable with an arched window, and seven bays of white sash windows over round-headed ground-floor windows with white fans. Its east end matches the tall wing. Two brick chimneys and a small raised roof where the wings cross stand above the ridges. After the Brelsford WSU Visitor Center (decision 0101), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/elmina_white_honors_hall.py` builds the hall in Blender from its OpenStreetMap outline. The hall stands about 3 degrees off north, so the script builds it square and turns it at the end, as Stevens Hall's does. It builds:
  - the walls: brick on a stone foot, a white band over the ground floor, a white frieze and cornice at the eaves, white sash windows on the upper floors and round-headed windows with white fans and keystones along the ground floor;
  - the tall wings' roofs: steep near the eaves, where the dormers sit, then gentle up to the ridge, as the survey's heights show. Each tall wing has a low white-edged gable at its end with a half-round window;
  - the west wing's steep roof and pediment, with white dentils under its cornice, the arched window and two small windows in the gable, the door in its middle bay and lamps either side;
  - the east door's white surround and little pediment, the two chimneys and a louvred lantern where the roofs cross;
  - two lamp posts at the west front and WSU's tall crimson sign by the walk in from Spokane Street, with ELMINA WHITE HONORS HALL reading upwards in white block letters on both faces.

  It's about 5,000 triangles, the most a landmark should have. The windows are most of it.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The hall now has its real cross shape, its pediment front, its dormered slate roofs and its sign.
- The photo shows the west front. The other walls repeat its window pattern, spaced to the walls' lengths. The east door, the lantern's shape and the sign's exact place are estimates from the aerial view and the survey.
- The survey shows the ground falling to a lower lawn west of the front. The map's ground there comes from the terrain, so the model only meets it.
