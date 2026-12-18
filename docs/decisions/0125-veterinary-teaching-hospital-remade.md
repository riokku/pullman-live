# 0125: Veterinary Teaching Hospital remade from photos

## Context

WSU's Veterinary Teaching Hospital, the College of Veterinary Medicine's animal hospital on the east side of campus, was painted in an early batch from a rough block model. The 2024 lidar survey and the aerial view show its real plan and heights: a long one-storey hospital with a two-storey block in its west half. Two WSU photos show its look: red brick on a pale granite base with concrete copings, a covered walk on brick piers, a brick sign wall with the veterinary V and the hospital's name, and its glass entrance. After the College Avenue Steam Plant (decision 0124), it was the next landmark with enough to go on.

## Decision

- **True shape, built from a script.** `docs/painting/veterinary_teaching_hospital.py` builds the building in Blender, square in its own frame and turned 24.2 degrees to sit on the OpenStreetMap outline. Its roofs are within about a metre of the survey nearly everywhere. It builds:
  - the one-storey hospital on the whole outline, its flat roof at about 11.6 m over the lowest corner;
  - the two-storey block in its west half, at about 19 m, with a row of upper windows;
  - red brick walls on a pale granite base, with concrete copings and a few windows on each side, two rows where the ground falls away at the north-west corner;
  - the covered walk along the north front: a concrete canopy on brick piers with granite feet, as in the photo;
  - the glass entrance under the walk, between brick piers;
  - the brick sign wall at the walk's west end, with the veterinary V and VETERINARY / TEACHING / HOSPITAL in three lines;
  - five loading doors with docks on the south side, the pyramid skylight and ten long skylights from the aerial view, roof units and six lamps.

  It's about 3,000 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, including the letters and the V, so the shared painted sheet keeps its room.

## Consequences

- The hospital now reads as the real one: a broad, low brick building with its covered walk and sign along the north front.
- The sign in real life uses mixed-case serif letters; ours are block capitals, like the other built signs. Where the sign wall and the entrance stand along the north front, the number of windows on each side, the loading doors and the roof units are estimates from the aerial view and the survey.
