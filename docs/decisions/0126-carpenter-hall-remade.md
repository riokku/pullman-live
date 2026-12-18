# 0126: Carpenter Hall remade from photos

## Context

Carpenter Hall, WSU's 1909 engineering building on the west side of the campus core, was painted in an early batch from a rough block model. The 2024 lidar survey shows its real plan and heights: a big C of four storeys with its open side to the east, filled by a one-storey block. OpenStreetMap's outline sits about three metres west of the walls the survey and the aerial view show. A WSU photo of the hall from 1916 shows its look, which has barely changed: a pale stone ground storey, red brick above with brick piers between bays of paired windows, a deep cornice, a low hipped roof, shaped parapets on the two end pavilions of the west front and a stone entrance up a flight of steps in the middle. After the Veterinary Teaching Hospital (decision 0125), it was the next landmark with enough to go on.

## Decision

- **True shape, built from a script.** `docs/painting/carpenter_hall.py` builds the hall in Blender, square in its own frame and turned 3.6 degrees. Its plan follows the survey's walls, not the outline, so the model stands where the real building does. Its roofs are within about a metre of the survey nearly everywhere. It builds:
  - the C: the long range on the west and the north and south wings, their cornice at about 20 m;
  - a stone ground storey and three brick storeys, with paired windows in every bay, brick piers between the bays, wider piers at the corners, a stone band, a frieze and a deep cornice;
  - the low hipped roof behind the cornice with its flat top, the stair house and chimney, a roof hatch and units;
  - the shaped parapets on the two end pavilions, on their west fronts and outer ends;
  - the stone entrance in the middle of the west front, with its steps, railings and lamps;
  - the one-storey block that fills the courtyard on the east, and doors on the other sides.

  It's about 4,600 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now reads as the real one: a tall, formal brick block with its stone base, pavilions and cornice, like the photo.
- The only photo is from 1916, so the east side, the courtyard block and the doors on the other sides are estimates from the survey and the aerial view. The low, sloping shapes the survey finds along the west front are taken to be trees, which the map already draws.
