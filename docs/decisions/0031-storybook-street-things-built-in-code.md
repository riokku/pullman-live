# 0031: The storybook street things, built in code

## Context

In drive mode the car can smash through made-up street things: fence panels, mailboxes, wheelie bins, street-name signs and traffic cones (`drive/smashables.ts`, `drive/scenery.ts`). They were drawn as simple shapes in code until five small Blender models downloaded, the first time someone drove. Those models were already simple and close to the storybook style (decision 0010), but they had flat colours without the painted light the rest of the town now has. The people, buses, cars, bridges and bus stops are now built in code (decisions 0025, 0026 and 0028 to 0030), and the street things should match them.

## Decision

`src/drive/streetKit.ts` builds the five in code, life-size and facing the same way as before, so where they stand and how the car knocks them over are unchanged:

- **Fence panel** (2.4 m): white pickets with pointed tops on two rails, a post with a flat cap at each end, and each picket a touch taller, shorter or leaning, like a hand-built fence. About 210 triangles.
- **Mailbox:** a round-topped box with a darker door and a pale latch on a chunky wooden post, with a red flag up on its side. About 120.
- **Wheelie bin:** a body widening to the top under an overhanging lid, a handle across the back and two wheels with hubs. Its body and lid stay pale, so each bin's own colour (grey, blue or green) shows through as before. About 180.
- **Street-name sign:** a pole with a round cap and two green blades at right angles, each with a pale line of lettering on both faces. About 120.
- **Traffic cone:** a square foot with a step, a fat cone and two white bands. About 120.

Each carries the painted light (warm on top, cool underneath) in its vertex colours. Mailboxes, bins and cones are still drawn a third bigger than life, to be seen from the chase camera. Nothing is downloaded for them any more, so they look the same from the first moment of driving. The Blender file and models (`assets/street/` and `public/models/street/`) are removed, with their rows in `assets/LICENSES.csv`, and so are the simple stand-in shapes.

## Consequences

- The street things match the rest of the storybook town.
- Changing one means changing `streetKit.ts`, checked by `tests/streetKit.test.ts` (standing on the ground, life-size, the triangle budget and the bin's pale body).
- Up to 2,500 fence panels can be out at once, so the triangle budget matters: keep each street thing under about 260 triangles.
