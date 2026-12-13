# 0011: One shared painted sheet for the whole town

## Context

Chris approved the hand-painted Audian Theater (version 2) and wants that look for everything (decision 0010). The theater has its own 1024 × 1024 painted picture. The map copies every painted picture into one atlas that holds only about four of them before they shrink, and Pullman has about 340 landmarks and thousands of houses. A picture per building can't scale.

## Decision

Buildings are painted with **one shared painted sheet** (`public/models/painted_sheet.jpg`, 1024 × 1024, about 80 KB), painted by `docs/painting/painted_sheet.py`.

- **Tiles.** The sheet holds up to 16 seamless tiles (bricks, cut stone, trim, slates, flat roof, glass, iron and wood, then lap siding and shingles for the houses of decision 0012). A surface picks one by its material name, ending in `_paint_<tile>`, and its texture positions count tiles, so the tile repeats over it. Tiles are only added at the end, so older models keep theirs.
- **Brightness, not colour.** A tile is a brightness around mid-grey. The map multiplies the surface's own colour by twice the tile, so one brick tile serves red, cream and brown brick alike.
- **The painted light lives in the model.** Warm tops, cool blue-violet shade in corners and near the ground, damp at the base and broad washes are stored as vertex colours, worked out in Blender (`docs/painting/brick_hall.py`).
- **No shimmer far away.** Where a tile would be only a few pixels across, the map fades it to plain colour, so distant walls stay calm and neighbouring tiles never bleed in.
- **Night.** Teal glass on the sheet glows warm at night. Panes painted in a darker teal stay dark, so some rooms are lit and some aren't.
- The town is still one mesh drawn in one go. The sheet is loaded only if a painted model uses it.
- The Audian Theater keeps its own picture as the one showpiece.

## Consequences

- Painting more buildings costs no more pictures. Each model grows from about 10–40 KB to about 75–210 KB, mostly from the bigger windows, frames, sills and ivy, and from the vertex colours.
- One script can paint a whole family of similar buildings (the first five WSU brick halls took about a second each), so families can move quickly.
- A family that needs a new surface (clapboard siding, shingles, concrete) adds a tile to the sheet.
- The look of a surface is shared: improving the brick tile improves every brick building at once, and a bad change affects them all.
