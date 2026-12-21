# 0167: Sella's remade

## Context

Sella's Calzone & Pizza is a restaurant at 1115 East Main Street, on the south side of the street, east of campus. On the map the building was a grey box with a sign, built in code. Its OpenStreetMap outline is about 21.8 m by 12.8 m, turned about 49 degrees to the map, with its long north-east side on the parking lot towards East Main Street. The lidar ground falls about 5 m across the outline, from the lot down to a grass bank on the south-west side, so the building is one storey tall on the lot and two storeys tall on the bank.

An earlier version of this model had to guess its look from the aerial view. Since then, written street-level notes were taken by hand from Street View pictures of May 2026, in December 2026. They say:

- the building is grey horizontal siding over a low stone-block base, under a flat roof;
- a deep maroon entry block rises above the roof in a tall pointed gable; in the gable, a triangular glass window holds a red neon "Sella's" inside an oval, with CALZONE PIZZA in small neon letters underneath;
- the entry is recessed into the block: a glass double door with glass side panels, up a few wide steps with handrails, and 1115 in white numbers running down the wall beside the door;
- left of the entry is a white reader board with black letters (it read THANK YOU! … GO COUGS!), and a long band of windows runs along the front at the left;
- there are no awnings; a patio at the right has a black metal railing, small tables and black-and-white striped umbrellas, and stone-block planters stand along the front.

## Decision

- **Matched to the notes, built from a script.** `docs/painting/sellas.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - grey lap siding over the low stone base, which follows the slope down the two ends, round the white flat roof with its units and a thin dark cap;
  - the long band of windows at the left of the front, with the white reader board above them reading THANK YOU! and GO COUGS!;
  - the maroon entry block standing out from the front and rising over the roof in a tall pointed gable, with the glass triangle, the red neon oval, SELLA'S and CALZONE PIZZA;
  - the recessed entry: the glass double door with glass side panels, two lights in the ceiling, 1115 running down the wall, and two wide steps with black handrails;
  - the walk along the front with three stone planters, and the patio at the right with its black railing and three tables under black-and-white umbrellas;
  - the lower floor facing the bank, and the flight of steps with a rail down the bank past the south-east end, kept from before.

  It's about 1,580 triangles.
- **Lit after dark.** The neon and the lights in the entry use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The neon script "Sella's" is shown in plain capitals, and the restaurant's own logo isn't copied.

## Consequences

- The building now reads as the real restaurant: a grey building with its tall maroon gable and red neon facing the lot, and its patio at the side.
- Some things are still guesses: the heights, the reader board's full message and where it hangs, the lower floor and the ends, which the notes don't describe, and the colour of the gable's roof. If new pictures turn up, the script can be changed and run again.
