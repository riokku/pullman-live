# 0121: Webster Hall remade from photos

## Context

Webster Hall, WSU's physical sciences tower, was painted in an early batch from a rough block model. The 2024 lidar survey, an aerial view that looks down its sides, and a WSU photo taken from one of its windows show the real building. It is the tallest building on campus: a pale concrete tower about 60 m tall in the middle of campus, just north of Neill Hall, with a raised plaza on a lower building to its east. After the BellTower Event Venue (decision 0120), it was the next landmark with good enough pictures to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/webster_hall.py` builds the building in Blender, square in its own frame and turned 3.6 degrees to sit on the OpenStreetMap outline. The roofs are within about a metre of the survey nearly everywhere. It builds:
  - the tower with its flat roof about 63 m above the lowest ground round it, on its real outline with the steps in its north and south walls;
  - deep pale concrete piers up every long wall, a concrete band in front of every floor and dark glass between them, as the aerial view and the photo show, the floors starting wherever they stand clear of the ground or the plaza;
  - solid concrete stair shafts at three corners, each with a tall slot of glass;
  - a concrete coping round the dark roof, and three roof units;
  - the plaza on the low building to the east, with a low wall round it, two raised planters and windows in the walls below where the ground falls away;
  - the two brown-roofed pavilions against the tower's east wall with their glass fronts onto the plaza, glass doors onto the plaza between them and on the north side, and five lamps.

  It's about 2,000 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The tower now looks like the real one: a tall pale concrete grid over its plaza, standing above the rest of campus.
- No photo shows a whole wall from the ground. The floor count, the spacing of the piers, the doors, the pavilions' walls and the roof units are estimates from the aerial view, the survey and the photo from the window.
