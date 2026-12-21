# 0163: Tin Tan Tacos remade

## Context

Tin Tan Tacos is a taco restaurant at 1515 NE Merman Drive, next to The Land on its west. (There is a second Tin Tan Tacos at 600 NE Colorado Street; this record is about the Merman Drive one.) On the map its building was a plain box. Its OpenStreetMap outline is about 19 m by 15 m, turned about 37 degrees to the map, its front facing the parking lot on Merman Drive.

A first version was guessed from the aerial view: red-orange brick, orange awnings, green sign boards and an entry porch. Since then, written street-level notes were taken by hand from Street View pictures of July 2025 (December 2026). They show:

- bright red walls that are a frame of red pilasters and a red top band, with charcoal-black panels filling the bays between them and pale panels at the bottom, not brick;
- a flat roof with the red band as its parapet, a large dark grey shingled mansard section at the right-hand (north) end, and a big boxy dark vent unit on the roof;
- a small projecting entry vestibule with a dark grey shingled mansard roof that carries the sign, and a glass door;
- the sign: a white board with a red border, TIN TAN in red capitals split by a small black silhouette of a figure in a hat, TACOS in red below, and a line of small red text under that;
- windows that look covered with dark panels, and no awnings.

## Decision

- **Rebuilt to the notes.** `docs/painting/tin_tan_tacos.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - red pilasters dividing every side into bays, charcoal-black panels filling them and pale panels along the bottom, under a red top band that stands proud as the parapet;
  - the dark grey shingled mansard section over the north end, sloping in from an overhang above the band to a flat top, with a soffit underneath;
  - the entry vestibule in red, with a glass door, a concrete step, two small lamps and its own small shingled mansard roof;
  - the sign on the vestibule's roof: a white board with a red border, TIN TAN and TACOS in red, and a thin red line for the small text;
  - grey steel doors at the north end and the back, the grey flat roof with the big dark vent unit and a smaller one.

  It's about 540 triangles.
- **The sign board and the lamps light up after dark**, using the map's lamp material, so the white board glows with the red letters on it.
- **Plain block letters, no logo**, as on the other built signs (decisions 0113, 0136). The little figure in a hat between TIN and TAN is the restaurant's own mark, so it isn't copied; the small red text under TACOS couldn't be read, so it's a plain line.
- **The awnings, the brick and the green boards are gone**: the notes show none of them.

## Consequences

- From the parking lot the restaurant now looks like the real one: a bright red frame with black panels, a shingled mansard at one end and the white sign over a small entry.
- Some parts are still guesses, because the notes only describe the front: how many bays each side has, where the back doors are, how big the mansard section is and how far it reaches, and the heights. If better pictures turn up, the script can be changed and run again.
