# 0296: Things in people's yards

## Context

With fences and mailboxes in (decision 0295), the yards themselves were still bare lawn, back yards most of all, and from above you mostly see back yards.

## Decision

Nearly every house gets a thing or two out front (a gnome, flamingos, a birdbath, a bike, toys, a wheelbarrow of flowers) and out back (lawn chairs, a barbecue, a trampoline, vegetable beds, washing, a picnic table, a paddling pool, firewood, swings).

- They change with the seasons: where something's put away, fall brings pumpkins, scarecrows and leaf piles, and snow brings snowmen and sleds (`src/yardOrnaments.ts`).
- Each needs clear ground all round it: nothing stands on a walk, driveway or street, or against a tree, bush or fence, and the way to the front door stays clear.
- They're drawn about a third bigger than life, like the driving game's mailboxes, so you can spot them from above.
- Only those within 260 m of the camera (110 m on phones) are drawn.
- In the driving game they go flying when you hit them, and are back up when you stop. They're hidden in the invasion game.

The shapes are built in code like the other street things (`src/yardShapes.ts`), not modelled in Blender: they're small, and seen by the dozen.

## Consequences

- All of it is made up: none of it says anything about the real people living there.
- Only houses with a front door of their own get them, not apartments.
