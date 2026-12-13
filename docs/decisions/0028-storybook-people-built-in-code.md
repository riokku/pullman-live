# 0028: The storybook people, built in code, and how they walk

## Context

The people out walking used five Blender walkers from before the storybook look (decision 0010). Their tops took each walker's colour, but there were only five shapes, they were slim and smooth, and they slid along the paths without moving their legs. Chris asked for people who really walk, smoothly and in the storybook style, with a lot of variety. The style guide asks for stocky people with heads about 1/5 of their height, big hands and feet, broad shoulders and one bold colour for each piece of clothing. The bus and the cars are already built in code (decisions 0025 and 0026).

## Decision

`src/peopleKit.ts` builds 36 looks in code from a short description of each (`peopleSpecs`, from a fixed seed):

- Grown-ups 1.55 to 1.75 m tall, a little slimmer or broader, and every sixth a child (about 1.1 m).
- Six skin tones; eight hairstyles (short, cropped, bob, long, bun, ponytail, curly, bald), going grey or white on about one in five; T-shirts, hoodies (with a hood and pocket), sweaters, open jackets, long coats and dresses over jeans, shorts or skirts, with WSU crimson a little more often; caps and beanies; and backpacks, shoulder bags, scarves, glasses and beards.
- Hair styles and tops go round lists of eight and seven, so no two looks share both, and the skin list moves on one every six looks, so the children don't all share one skin.
- Each look is 600 to 920 triangles, with the painted light (warm on top, cool underneath) in its vertex colours, and keeps its own colours (`paint` 0).

Every corner also records which limb it belongs to and where that limb's joint is (`limb`): hips, knees or shoulders. `walkCycle` moves them in the graphics card, so the walking costs almost nothing:

- The legs swing from the hips (about 24° each way), and each knee bends as its foot swings forward, then straightens to land.
- The arms swing from the shoulders, opposite to the legs, and the body bobs up a little as the legs pass and sways side to side.
- Each walker has its own place in the stride (`stride`), moved on by how far they actually walked, one full stride every 1.2 m for a grown-up (shorter for smaller people). So their feet keep to the ground, and quick walkers step faster. Walkers start at different points, so a crowd never steps together.

The waiting passengers in drive mode use the same looks, standing still. Nothing is downloaded for the people any more, so they appear with the map. The Blender files (`assets/people/` and `public/models/people/`) are removed, with their rows in `assets/LICENSES.csv`.

## Consequences

- The people match the town, the bus and the cars, and every crowd looks mixed.
- Changing a look means changing `peopleSpecs` or the parts in `peopleKit.ts`, checked by `tests/peopleKit.test.ts` (height, feet on the ground, triangle budget, variety and where each limb's joint is).
- The walk is the same simple swing for everyone. Running, waving and sitting would need more limb kinds; the joints are already there to add them.
