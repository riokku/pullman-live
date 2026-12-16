# 0092: Troy Hall remade from photos

## Context

Troy Hall was painted in an early batch from a rough block model. WSU's photos of it, taken after its renovation and while its old walls were held up during the work, and the 2024 lidar survey show the real building. It is an early twentieth-century brick hall that was rebuilt inside its old walls and enlarged in 2017. The old walls form a U: a long middle block between two end pavilions. Each has three floors of red-brown brick over a basement of cream stone, with a cream band under the second floor, a cream cornice and a brick parapet with cream coping. The parapet rises in low curves over the middle of each front. The new wing fills the U on the north side: three storeys of glass in a grey metal frame, with a grey stair tower against the west pavilion. The roof is flat at about 18 m over the lowest ground, under a large pale grey louvered housing for the machinery, about 5 m tall. After Stevens Hall (decision 0091), it was the next campus landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/troy_hall.py` builds the hall in Blender. The old walls follow its OpenStreetMap outline. The hall stands about 2.7 degrees off north, so the script builds it square and turns it at the end, as Stevens Hall's does. It builds:
  - the old walls: cream stone basement, brick, the cream band, cornice, parapet and coping, the low curves in the parapet, brick piers between the bays, and tall white-framed windows with cream sills, with basement windows where the ground leaves room;
  - the new wing: grey foot, glass from floor to roof with grey mullions and floor lines, a grey frame and the grey stair tower;
  - the flat roofs, the louvered machinery housing and a smaller box of units beside it.

  It's about 2,200 triangles.
- **The new wing comes from the survey.** OpenStreetMap's outline stops at the old walls. The survey shows the wing standing about 4 m north of the pavilions, so the model builds it there.
- **Some windows stay dark at night.** About a quarter of the old windows, chosen with a fixed seed so they're the same every time. The glass wing glows all over at night, like a lit study space.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The hall now has its real height and its old cream-and-brick walls. Its glass wing and rooftop housing are also there, as they stand today.
- The photos show the west pavilion and the new wing best. The window bays of the other sides follow the photos of the old walls, and the stair tower's size and the box of units on the roof are estimates from the survey.
