# 0162: Cougs Corner Mart and its fuel canopy remade

## Context

Cougs Corner Mart is a convenience store on Northeast Merman Drive, near Terre View Drive and the apartments north of campus. On the map the store and the roof on its forecourt were plain boxes. Their OpenStreetMap outlines are:

- the store, about 18 m by 12.5 m, turned about 37 degrees to the map, its front facing the forecourt and Merman Drive;
- the roof on the forecourt, about 20 m by 8.7 m, beside the store.

The aerial view shows:

- the store's pale flat roof with a few units, and a dark strip along its front, like a flat awning;
- the forecourt roof as a white rectangle over open concrete, with no walls, like a fuel canopy over pump islands.

No photo of either could be fetched from the sites this project can reach. Their look is read from the aerial view, the outlines and how convenience stores and fuel canopies are usually built.

## Decision

- **True shapes, built from two scripts.** Each builds its model in Blender, in its own frame, turned to the map.
  - `docs/painting/cougs_corner_mart.py` builds pale tan walls with crimson trim over a stone foot, up to a parapet round the flat roof with its units; glass doors in the middle of a row of shop windows, with a step and an ice chest; the dark flat awning along the front with lights underneath; and COUGS CORNER MART in white letters on a crimson board above the awning. It's about 510 triangles.
  - `docs/painting/cougs_corner_canopy.py` builds the white top on a deep fascia with a crimson band and COUGS CORNER in crimson letters on both long faces, lights underneath, and three pump islands across it, each with a pump and two columns holding up the top. It's about 410 triangles.
- **Crimson, for the Cougs in the name.** The store's real colors aren't known, so the trim, the board and the canopy's band take WSU's crimson.
- **Lit after dark.** The store's sign, the lights under the awning and the canopy's lights use the map's lamp material.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). No fuel brand is shown, because it isn't known.

## Consequences

- The corner now reads as a convenience store with fuel pumps out front, instead of two plain boxes.
- Without photos, these are estimates: the colors, the heights, the doors and windows, the signs, and the number of pump islands. If photos turn up, the scripts can be changed and run again.
