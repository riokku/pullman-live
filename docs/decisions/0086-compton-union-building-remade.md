# 0086: Compton Union Building remade from photos

## Context

The Compton Union Building (the CUB) was painted in batch 17 from a rough block model: one long brick box, the same height all round, with ribbon windows and a single cream entrance. The real building is built into a hill. Its Terrell Mall doors on the south are about 18 m above the ground on its north side, and the 2024 lidar survey shows a cluster of blocks of different heights: a tall middle block about 30 m up, a taller block behind Terrell Mall about 35 m up, lower wings to the west, a cream block to the east, and a glass bridge running north-east to a stair tower above the practice fields. After the five sports buildings (decisions 0081 to 0085), Chris picked the CUB next.

## Decision

- **True shape, built from a script.** `docs/painting/compton_union_building.py` builds the building in Blender from its OpenStreetMap outline. The lidar survey lines up with the outline here, so nothing has to be moved. The outline is cut into sixteen blocks, each with its own roof height from the survey. Each block's outside walls start at the ground and its walls above lower roofs start at those roofs, so the steps between the blocks come out on their own. It builds:
  - orange-red brick with long ribbon windows floor over floor, each with a white sill, only where the window clears the falling ground;
  - sunshades over the windows of the tall block facing Terrell Mall, and the dark plant room and the mast on its roof;
  - the two floors on Terrell Mall: glass between cream stone piers, a glass floor above, and the cream stone main entrance with its canopy, lamps and sunshades;
  - the cream east block with its own entrance at the south-east corner;
  - the glass bridge from the courtyard to the cream stair tower, standing on two piers.

  It's about 2,400 triangles, and uses only the shared painted sheet.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.

## Consequences

- The CUB now steps down the hill as it does in real life, tall and brick over the practice fields and two floors high on Terrell Mall.
- It needs no picture of its own, so the shared atlas still has room for one more strip.
- The "CUB Compton Union Building" lettering over the south-east doors isn't painted. It could be added as a small picture if Chris wants it.
- No clear photo of the west side, the courtyard or the stair tower could be found. Those parts, and the window rows, are estimates based on the aerial photo and the lidar survey.
