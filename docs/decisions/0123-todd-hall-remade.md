# 0123: Todd Hall remade from photos

## Context

Todd Hall, home of WSU's Carson College of Business in the middle of campus, was painted in an early batch from a rough block model. The 2024 lidar survey and the aerial view show its real plan and heights, and a WSU photo shows its entrance close up: red brick with pale cast-stone bands, white-framed windows, banded brick piers and a cast-stone canopy lettered CARSON COLLEGE OF BUSINESS. After the Student Recreation Center (decision 0122), it was the next landmark with enough to go on.

## Decision

- **True shape, built from a script.** `docs/painting/todd_hall.py` builds the building in Blender, square in its own frame and turned 3.6 degrees to sit on the OpenStreetMap outline. Its roofs are within about a metre of the survey nearly everywhere. It builds:
  - the five-storey west block and the main range at about 20 m, with a raised top floor in the middle and its ribbon of windows;
  - the six-storey east block at about 26 m, the five-storey wing north of it, and the south-east block with a grey metal roof over its north half;
  - the low wing along the south side, onto the lawn, with its taller middle;
  - red brick walls on a concrete base, a cast-stone band over the ground floor and one under the parapet, and a row of white-framed windows on cast-stone sills on every floor, kept clear of doors and of the lower blocks built against each wall;
  - the entrance from the photo, with its banded brick piers, copper-brown doors and the lettered cast-stone canopy, low concrete walls in front, doors on the north side and onto the lawn, roof units and six lamps.

  It's about 3,200 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, including the letters, so the shared painted sheet keeps its room.

## Consequences

- Todd Hall now reads as the real one: a big red-brick block of offices and classrooms stepping up to its six-storey east end.
- Only the entrance is seen close up in a photo. Which side it's on, the other doors, the number of windows on each wall and the roof units are estimates from the aerial view and the survey.
