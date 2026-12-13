# 0014: Storybook trees

## Context

The style guide (decision 0010) asks for trees with "full, rounded, clumpy crowns with clear masses of leaves, and trunks that thicken and flare at the base". The five tree models from December 10 were one faceted umbrella or cone each (42–94 triangles) on a thin stick: a street maple's crown started more than halfway up the tree. Where each tree stands, how tall and wide it is, and which kind it is stay as decided in decision 0004 (the lidar survey).

## Decision

- **New models, made in Blender by a script.** `docs/painting/storybook_trees.py` builds all five kinds in Blender and saves `assets/trees/trees.blend` and the glTF (then `gltf-transform meshopt`), so they can be rebuilt or tweaked. Each kind is drawn after the tree it stands for in Pullman:
  - **Maple** (street and yard trees): a full dome of seven rounded leaf masses, starting about a third of the way up, on a trunk that forks into three limbs.
  - **Cottonwood** (creeks): a thick trunk forking low into three big limbs under a broad, lumpy, open crown.
  - **Poplar** (farm windbreaks): a narrow column of four masses.
  - **Spruce** (Colorado blue spruce in yards): five drooping skirts of branches, each rim dipping into branch tips.
  - **Ponderosa pine** (hills and woods): a tall cinnamon trunk with bare limbs and seven clumped tufts of needles up top.
- **Every trunk flares into roots** at the foot and tapers up into the crown.
- **Painted light.** The crown's colours carry painted light and shade: lighter on top and on the outside of each mass, darker and cooler (blue) underneath, each mass a touch different. The map still tints the crowns with the season's colours (`seasons.ts`), so autumn, winter and snow work as before.
- **Full shapes only near the camera.** The full models are 110–225 triangles, two to four times the old ones; drawn for all 30,000 trees they would add about 3 million triangles. So each kind also has a simpler far version (56–83 triangles, about what the old models cost), stretched to the same size. Trees within 650 m of the camera are drawn with the full shapes and the rest with the far ones (`src/treeDetail.ts`). Each tree swaps on its own, in the graphics card, as it crosses 650 m, where it is small on screen; which trees might be near is worked out again whenever the camera has moved 60 m.
- The forest's own meshes keep every tree, so the seasons and drive mode (knocking trees over) work on them as before; each frame the near trees copy where they stand, how they lean and what colour they are.

## Consequences

- Trees read as trees close up: clumps of leaves you can see between, and trunks with roots, in the same painted light as the buildings.
- The far trees cost about what the old models did, and the full ones are drawn only for the few thousand trees near the camera.
- The model file is 51 KB, up from 25 KB.
- Species are still picked by setting (decision 0004), not surveyed.
- Trees don't sway in the wind yet; that is a separate change.
