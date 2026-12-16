# 0094: Schweitzer Engineering Hall remade from photos

## Context

Schweitzer Engineering Hall was painted in an early batch from a rough block model: a three-storey brick box with rows of plain windows and tall blue-green panels at its corners. The hall opened in 2026, and WSU's photos of it show the real building differs. It is a two-storey engineering hall on the corner of College Avenue and Spokane Street, on ground that falls about 4 m from east to west:

- walls of red-orange brick with a darker soldier course along the top and a grey metal coping, and tall windows in bays, one over the other with a dark grey panel between them;
- a two-storey box of tinted glass in a dark frame at the north-east corner, over a dark band and a glass ground floor;
- the front door on the east side, under the glass box, with the hall's name in white letters over it;
- a dark grey base where the ground falls away on the west.

After the Kimbrough Music Building (decision 0093), it was the next campus landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/schweitzer_engineering_hall.py` builds the hall in Blender from its OpenStreetMap outline. The hall stands about 3.3 degrees off north, so the script builds it square and turns it at the end, as Thompson Hall's does. It builds:
  - the brick walls over a dark grey base, the soldier course, the coping and the flat roof;
  - the glass box on the east and north sides, with its mullions, transom and dark band, and the glass ground floor under it and round the corner;
  - the front door and the name, SCHWEITZER ENGINEERING HALL, in small white block letters;
  - a glass stair corner at the north-west end;
  - the bays of windows on the brick walls, with lower-level windows where the ground falls away;
  - a screened box for the machinery on the roof.

  It's about 2,300 triangles.
- **Heights come from the photos.** The 2024 lidar survey was flown while the hall's site was still being dug, so it shows no building. The ground floor (about 4.4 m), the dark band (about 2 m), the glass (about 7.8 m) and the brick walls' top (about 15 m over the east plaza) are measured from the photos. The ground floor is set level with the plaza on the east side.
- **Some windows stay dark at night.** About a quarter of the brick walls' windows, chosen with a fixed seed so they're the same every time. The glass box glows all over.
- **No picture of its own.** Everything uses the shared painted sheet. The name is built from small blocks, not painted.

## Consequences

- The hall now has its real height and its two storeys, the glass corner over the front door, its name and its brick bays.
- The photos show the east and north sides. The south and west sides follow their window bays, the glass stair corner is drawn from the edge of one photo, and the machinery box on the roof is a guess.
- The ground around the hall still comes from the 2024 survey, taken while the site was dug. When a newer survey is out, the ground there can be redone.
