# 0090: Thompson Hall remade from photos

## Context

Thompson Hall was painted in an early batch from a rough block model: a brick box with plain windows, hipped roofs, a tall round tower and a square castle-like tower with battlements on its west side. The 2024 lidar survey and photos of its west front show the real building differs. It is the campus's oldest building, finished in 1895, in bright orange-red brick on a grey rough-cut stone basement, with three floors of tall white-framed windows. A steep hipped roof of grey shingles has its eaves at about 14 m over the lowest ground. On the west front, three steep stone-capped gables stand between two round turrets. Both turrets rise a floor above the eaves. The south one ends in a tall cone spire, about 31 m up; the north one in a low, nearly flat pale cap at about 20 m, with no battlements. On the east side, a block stands forward under its own gable, with an arched doorway up a flight of steps. After Murrow Hall (decision 0089), it was the next central-campus landmark to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/thompson_hall.py` builds the hall in Blender from its OpenStreetMap outline. The hall stands about 3.3 degrees off north, so the script builds it square and turns it at the end, as Murrow Hall's does. It builds:
  - the brick walls on their grey stone basement, with cream bands at the basement's top, under the second floor and at the eaves, and tall white-framed windows floor over floor, with basement windows where the ground leaves room;
  - the west front: three gables with stone copings, finials and paired round-headed attic windows, with paired windows under them that are round-headed on the first floor;
  - the two turrets, with windows around their outer side and small windows in their top floor over the eaves: the south one under a slate-grey spire with an iron finial, and the north one under its low cap;
  - the long hipped roof, the smaller hips at the east side and two tall brick chimneys;
  - the east block under its gable, with a round-headed window in the gable and an arched doorway with wooden doors up a flight of concrete steps with handrails.

  It's about 2,500 triangles.
- **Heights come from the survey; the outline places it.** The eaves, the gables' tops (about 20 m), the main ridge (about 24 m) and the two turrets' tops are read from the lidar. The survey sits about 2 m south and 1 to 2 m east of the OpenStreetMap outline here, so the model keeps to the outline, which is where the map seats it.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The hall now has its real height and roof, its gabled west front between the spire and the dome, its stone basement and its east doorway.
- The clearest photos show the west front. The north, south and east sides follow its floors and window spacing, and the east block and its steps are estimates from the aerial photo and the survey.
