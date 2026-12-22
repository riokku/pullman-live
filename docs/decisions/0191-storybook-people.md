# 0191: Softer, rounder storybook people

## Context

The townspeople (decision 0028) were made of boxes and few-sided tubes with flat-shaded sides. From the map
they read well, but close up, and above all from the car, they looked blocky: faceted ball heads, box bodies
and stick arms.

## Decision

- The same 36 looks, from the same list and seed, are rebuilt from soft shapes (`src/peopleShapes.ts`):
  sloping shoulders, tapered arms and legs, mitten hands with a thumb, round-toed shoes and a neck. Children
  have slightly bigger heads. Height, joints, walk, paths and numbers of people are unchanged.
- Faces have eyes with a glint, brows, a button nose, warm cheeks and a smile. Each hairstyle is one shape
  with its own hairline, and lies flat under a hat. Clothes have collars, hems, pleats, lapels, buttons,
  pockets and straps. It is all shapes and vertex colours, with no pictures, real people or logos.
- People are shaded smoothly with their own finish (`peopleFinish`). The town's brush strokes are worked out
  facet by facet and fixed to the ground, so they would bring the facets back and crawl over walkers. The
  direction each limb faces now turns with it, so the light stays right as they walk.
- `src/peopleDetail.ts` draws people within 60 m of the camera closely and the rest with a simple shape, and
  leaves out anyone hidden. Before, hidden people were still sent to the graphics card, shrunk to nothing.
- In the car, skirts and coats lie over the lap instead of hanging through the seat.

## Consequences

- A person close up averages about 1,670 triangles (1,280 to 2,170), up from about 740 (600 to 920). Corners
  are now shared, so there are about 1,090 to work out, down from about 2,230.
- A person far off is about 300 triangles, near the style guide's 250 for a walker. As most people are far
  off or hidden, a usual view should draw fewer triangles than before.
- A look with people both near and far takes two draws instead of one; a look with nobody showing takes none.
- The camera's place is taken from the last picture drawn, so the switch can be one frame late.
- The walkers, the groups and the waiting passengers share one set of shapes, built once at the start instead of
  once for each.
- Speed has not been timed on a phone.
