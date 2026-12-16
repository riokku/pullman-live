# 0091: Stevens Hall remade from photos

## Context

Stevens Hall was painted in an early batch from a rough block model: brick boxes under plain gabled roofs. The 2024 lidar survey and photos of it, old and new, show the real building differs. It is WSU's oldest residence hall, built in the 1890s as the women's hall. It is three blocks in a row from south to north: a south block and a north block joined by a narrower middle wing. Its lower floors are dark red brick over a stone foot; its top floor and its many gables are covered in grey shingles. Its roofs are steep and grey, with their ridges at about 16 m over the lowest ground. A long two-storey porch runs along the middle wing's west side, on stone piers with white posts above and a railing on its roof. After Thompson Hall (decision 0090), it was the next central-campus landmark to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/stevens_hall.py` builds the hall in Blender from its OpenStreetMap outline. The hall stands about 3.4 degrees off north, so the script builds it square and turns it at the end, as Thompson Hall's does. It builds:
  - the walls: a stone foot, dark red brick to the top of the second floor, grey shingles above with a white band between, and white-framed windows floor over floor, with basement windows where the ground leaves room;
  - the roofs: a gabled roof over each block, hipped at the north block's west end, and gables on every side. There are two on the south front, three on the north front, two over the porch and one on the east side, each with white rake boards and attic windows;
  - the porch on the middle wing's west side, with stone piers, a deck, white posts, a railed roof and a small white pediment over the steps to its doors;
  - a low stone arcade with arched openings and a railed terrace on its roof, at the south block's west end;
  - a white portico with steps at the north front.

  It's about 1,600 triangles.
- **Heights come from the survey; the outline places it.** The eaves (about 12 m), the ridges and the gables' tops are read from the lidar, which sits a metre or two east and north of the outline here. The model keeps to the outline, which is where the map seats it.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The hall now has its real height and shape, its brick-and-shingle walls, its many gables and its long west porch.
- The photos show the west porch, the south block and the north front best. The window spacing, the gables on the east side and the arcade at the south-west corner are estimates from the survey and the aerial photo, and the north door's place under its portico is a guess.
