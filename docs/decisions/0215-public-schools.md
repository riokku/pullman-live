# 0215: Pullman High School and two elementary schools

## Context

Three of the biggest buildings on the map were plain red boxes with even rows of windows: Pullman High School (the largest, about 14,000 square metres), Sunnyside Elementary and Jefferson Elementary. OpenStreetMap has no names for them. Each was identified by its street address, which matches where it stands, and by photos whose shape matches the aerial view: the architect's (NAC Architecture) and two Wikimedia Commons photos of the high school as rebuilt in 2014-2018, and the school district's own photo of each elementary's front. Photos were looked at, not copied.

## Decision

- **Three models, one shared kit.** `docs/painting/school_parts.py` holds what they share (walls that follow the ground, mixed brickwork, windows with bars, hipped and gabled roofs, letters, flags, painted light), with one script for each school beside it.
- **Pullman High School** (about 4,500 triangles): three bent wings of buff brick with the glass "learning cubes" held out over the path, the all-glass commons, the dark brick library, the south entrance under its sloping canopy with the outside stairs, the tall gym with its leaning edge and milky windows, the curved sign wall and the flagpole.
- **Sunnyside Elementary** (about 2,500): tan walls on a grey block foot under grey hipped roofs with cut-off corners, the dark walls round its flat roofs, the set-back entrance, the gym, the sign board and the flagpole.
- **Jefferson Elementary** (about 2,150): brick under big gable roofs, the deep porch on brick pillars, and the white triangle with its arched window over the doors. Its north wing is drawn at its present length, about 10 m longer at each end than the map's outline.
- **The ground outside**, traced from aerial photos in `src/sites/`: drop-off loops, plazas and walks up to the doors, planted beds, and play courts. The school lots traced earlier are left as they were.
- **New roofs (`newRoofs`).** A site file can now mark parts built since the map was drawn, because the tree survey took those roofs for trees: Jefferson's north wing, and a corner of the high school that reaches past its outline.
- `tools/landmark-footprint.mjs` has a new `--margin`, so a model can reach a sign standing out in front.

## Consequences

- The schools can be recognised from the air and from the street, and their windows light up at night.
- Heights are worked out from the photos (against the doors) and the lean of the aerial view, not measured by survey.
- Some sides aren't in any photo found: the high school's north and east sides, and every side but the front of the two elementaries. Their windows and doors are estimates, as are the words on Sunnyside's sign board, which can't be read in its photo.
- The models carry no school crests or mascots.
