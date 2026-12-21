# 0164: The Land remade

## Context

The Land is a bar and restaurant at 1525 NE Merman Drive, in the small commercial pocket where Merman Drive meets Terre View Drive. On the map its building was a plain box. Its OpenStreetMap outline is about 25 m by 19 m, turned about 35 degrees to the map, its front end facing Merman Drive and its parking lot along the north-east side.

A first version was guessed from the aerial view: grey board walls with green trim, big front windows, a patio with picnic tables and THE LAND over the door. Since then, written street-level notes were taken by hand from Street View pictures of July 2025 (December 2026). They show:

- walls of tan split-face concrete block, with block pilasters dividing the front;
- a flat roof with a deep mansard band of blue-grey shingle siding all along the top, and small black gooseneck lamps over it;
- on the Merman Drive side, a row of small dark punched windows, one grey steel door with faint address numbers above it, and a ramp with steel handrails along the front;
- no sign on the building's street side, and no awnings;
- a pole sign by the Merman Drive sidewalk: a black box with THE in small gold capitals stacked upright on the left and LAND in big gold-orange capitals made to look like marquee light-bulb letters, a white reader board under it reading OPEN DAILY AT 1100 in black, all on one black steel pole.

## Decision

- **Rebuilt to the notes.** `docs/painting/the_land.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - tan block walls with a slightly darker course near the foot, and on the front seven block pilasters dividing it into six bays;
  - a small dark window in five of the bays and the grey steel door in the sixth, with 1525 in faint numbers above it;
  - the concrete ramp along the front up to a landing at the door, with black steel handrails and posts;
  - the deep blue-grey shingle mansard band all round the top, standing out at its foot over a soffit, and eleven small black gooseneck lamps reaching out over it on the front and the parking side;
  - small dark windows and grey steel doors on the other sides, and the white flat roof with its units behind the band;
  - the pole sign by the sidewalk, on both faces: THE stacked upright in gold, LAND in gold-orange bulbs, and the white reader board with OPEN DAILY AT 1100 in black.

  It's about 1,690 triangles.
- **The pole sign and the gooseneck lamps light up after dark**, using the map's lamp material, which glows a warm white at night. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136); LAND's bulbs are drawn one per square of the same letters.
- **The patio and picnic tables are gone**, and so are the signs over the doors: the notes show neither.

## Consequences

- From Merman Drive the bar now looks like the real one: a tan block building under a blue-grey shingle band, with its marquee pole sign out by the sidewalk.
- Some parts are still guesses, because the notes don't cover them: the parking side, the side away from the street and the back, how many windows there are, how long the ramp is, where exactly the pole sign stands, and the heights. If better pictures turn up, the script can be changed and run again.
