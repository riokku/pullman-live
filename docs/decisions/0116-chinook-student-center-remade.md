# 0116: Chinook Student Center remade from photos

## Context

The Chinook Student Center was painted in an early batch from a rough block model. It is the student centre on the north side of campus by Northeast Stadium Way, set into a hill: the ground is about 13 m higher on its west side than its east. The 2024 lidar survey, the aerial view, WSU's photo of the white Cougar head on its crimson wall and WSU's drawings of its new front show the real building. After the Allen Center (decision 0115), it was the next landmark with good enough pictures to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/chinook_student_center.py` builds the building in Blender, square to the map, on the OpenStreetMap outline:
  - one flat roof at the survey's height, about 18.4 m above the lowest ground, so the building is only one storey above the plaza on its west side and about four storeys on its east side;
  - crimson metal panels on every wall, with a ribbon of windows under the roof, over a brick base with rows of windows where the ground falls away;
  - the curved crimson spine the aerial view shows, running across the roof from the north-east corner to the front along a circle's arc, about 2 m above the roof, with strips of glass along its sides, rising to about 4.3 m where it meets the front;
  - the glass front on the plaza, facing south-west, under a thin white canopy on slim posts, with a steel trellis of posts, beams and slats in front of the spine's end, and low stone walls, as WSU's drawings show;
  - a glass entrance under a white canopy at the low east corner, a few roof units and four lamps;
  - WSU's Cougar head in white, about 7 m wide, on the crimson wall facing Stadium Way.

  It's about 2,000 triangles.
- **The Cougar head is WSU's own drawing.** The script carries the outline of the official Cougar head from brand.wsu.edu (icon.svg), its curves cut into short straight lines and filled as flat shapes, with the eye left open. It is used for now with Chris's approval, as on Martin Stadium and Beasley Coliseum (decisions 0081 and 0082). It's a WSU trademark, not covered by our CC0 licence; `assets/LICENSES.csv` and the README say so.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: the crimson block on its hill, the curved spine across its roof, the glass front with its canopy and trellis, and the Cougar head facing the road.
- WSU's drawings date from before the work was finished, and the photo shows only the Cougar head. Where the Cougar head sits on the wall, the brick base, the windows, the east entrance and the roof units are estimates.
- If WSU objects, or when Chris decides the exception is over, delete the `cougar(...)` call and rebuild.
