# 0162: Cougs Corner Mart and the closed-in canopy beside it remade

## Context

Cougs Corner Mart is a convenience store at 1960 NE Terre View Drive, on the corner of Terre View Drive and Merman Drive, near the apartments north of campus. On the map the store and the roofed structure beside it were plain boxes. Their OpenStreetMap outlines are:

- the store, about 18 m by 12.5 m, turned about 37 degrees to the map, its front facing the lot and Merman Drive;
- the structure beside it, about 20 m by 8.7 m, which OpenStreetMap and the aerial view suggest was a fuel canopy.

An earlier version of these models had to guess their look from the aerial view. Since then, written street-level notes were taken by hand from Street View pictures of September 2025 (from Terre View Drive) and August 2018 (from the lot), in December 2026. They say:

- the store has white horizontal lap siding under a flat roof, with a sloping red standing-seam metal mansard band all round and a white trim strip along its bottom edge; the band overhangs the shop front;
- the front is a glass storefront with the door near the right end, a white ICE freezer by the door and posters in the windows;
- a low white board fence wraps a raised deck at the left end, with wooden steps and a door in it;
- a white sign stands on the roof edge at the right end: Cougs / Corner / Mart in red letters on three lines, a picture of a cougar beside them, and Beer Wine Soda in dark letters along the bottom;
- the structure beside it has white painted block walls with one open end, under the same red mansard roof with white trim, and no fuel pumps could be seen in September 2025.

## Decision

- **Matched to the notes, built from two scripts.** Each builds its model in Blender, in its own frame, turned to the map.
  - `docs/painting/cougs_corner_mart.py` builds the white lap siding; the red standing-seam mansard band with its seams, its white trim strip and its overhang over the front; the glass storefront with three posters and the glass door near the right end, with a step and the white ICE freezer; three lights under the overhang; the raised deck at the left end with its door, wooden step and low white board fence; and the roof-edge sign at the right end, a lit white board with COUGS / CORNER / MART in red and BEER WINE SODA in dark letters. The flat roof keeps its units. It's about 880 triangles.
  - `docs/painting/cougs_corner_canopy.py` builds the closed-in structure: white painted block walls with inner faces, a concrete floor and ceiling, the same red mansard roof with white trim and seams, and four lights inside. The old pump islands, pumps and COUGS CORNER letters are gone, because the notes found no pumps. It's about 260 triangles.
- **Lit after dark.** The roof-edge sign, the lights under the overhang and the lights inside the structure use the map's lamp material.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The cougar picture on the sign isn't copied.

## Consequences

- The corner now reads as the real store: white siding under a red metal roof band, with its sign at the right end and a closed-in structure beside it under the same roof.
- Some things are still guesses: the heights, the deck's size, which end of the structure is open (the model leaves the north-east end open), and how much the band overhangs. If new pictures turn up, the scripts can be changed and run again.
