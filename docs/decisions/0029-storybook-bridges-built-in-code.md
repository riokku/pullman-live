# 0029: The storybook bridges, built in code

## Context

Every bridge in the map data is built from six parts laid along it (`bridgeLayout` in `src/bridges.ts`, decision 0008): a deck and two railings for each stretch, a block under each end and piers under long bridges. The parts were a small Blender file from before the storybook look (decision 0010): flat grey concrete, a thin steel rail on the road bridges, thin green rails on the footbridges and square piers. The people, the bus and the cars are now built in code in the storybook style (decisions 0025, 0026 and 0028), and the bridges should match.

## Decision

`src/bridgeKit.ts` builds the six parts in code, the same size as before, so the layout, the walkers and cars crossing on the decks, and the buses on the road bridges are unchanged:

- **Road railing:** a chunky cream concrete parapet, 0.9 m tall, with a rounded cap, and a post standing proud of it once a part (about every 3 m).
- **Footbridge railing:** green posts every 1.5 m, with a handrail, a middle rail and a kick rail along the bottom.
- **Road deck:** a cream slab over a deep band of shadow, where the beams would be.
- **Footbridge deck:** planks laid across, in two warm browns, with dark gaps between them, on two steel beams.
- **End block:** courses of stone, each set a little in or out, under a cream cap.
- **Pier:** an eight-sided column that narrows as it rises, on a foot and under a wide cap.

Each part is under 250 triangles, with the painted light (warm on top, cool underneath) in its vertex colours. Nothing is downloaded for the bridges any more, so they appear with the map rather than a moment later. The Blender files (`assets/bridges/` and `public/models/bridges/`) are removed, with their rows in `assets/LICENSES.csv`.

## Consequences

- The bridges match the rest of the storybook town.
- Changing a part means changing `bridgeKit.ts`, checked by `tests/bridges.test.ts` (each part's size as the layout stretches it, its triangle budget and its painted light).
- The parts are still stretched to each bridge's width and height, so details across a deck or down a pier stretch with them. That's why the posts and planks run along the bridge, where the stretch is small.
