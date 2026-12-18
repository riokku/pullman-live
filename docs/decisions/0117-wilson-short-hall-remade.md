# 0117: Wilson-Short Hall remade from photos

## Context

Wilson-Short Hall was painted in an early batch from a rough block model. It is the red brick hall in the middle of campus, shaped like a U round a courtyard on its south side. WSU's photo of its courtyard entrance, an aerial view and the 2024 lidar survey show the real building. After the Chinook Student Center (decision 0116), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/wilson_short_hall.py` builds the hall in Blender, square to the map, on the OpenStreetMap outline:
  - the U at the survey's height, a flat roof at about 21.4 m above the lowest ground, with a cream parapet to about 22.1 m;
  - four floors of red brick over a cream stone base, with a cream water table and a cream band over the ground floor, and a deep cream cornice all round under the parapet;
  - tall white-framed sash windows in even bays on every floor, each with its stone sill, and small windows in the base where the ground falls away to the south;
  - in the courtyard, a stone terrace at the ground floor's level with broad steps down to the walk between low brick walls with cream copings and two black handrails, as in the photo;
  - a cream porch on four round columns in front of the double doors and their fanlight;
  - three small plant rooms on the roof where the survey shows them, another on the west wing, and four old-style lamps.

  It's about 3,800 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: red brick with cream trim and white windows, and the courtyard's steps up to its columned porch.
- The photo shows the courtyard entrance. The other walls copy its windows; the size of the porch, the low wing the aerial view shows in the courtyard (left out, as the survey shows nothing there) and the plant rooms are estimates.
