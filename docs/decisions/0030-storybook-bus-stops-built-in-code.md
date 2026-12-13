# 0030: The storybook bus stops, built in code

## Context

Every bus stop has a sign, turned to face the view and drawn bigger when the camera is far away, and the dozen busiest stops have a shelter (`transit/shelters.ts`). Both were a small Blender file from before the storybook look (decision 0010): a square sign on a thin pole, and a flat-roofed grey shelter. The people, buses, cars and bridges are now built in code in the storybook style (decisions 0025, 0026, 0028 and 0029), and the stops should match.

## Decision

`src/transit/stopKit.ts` builds the stop in code, the same size and facing as before, so where the stops and shelters go is unchanged:

- **Sign:** a chunky panel with round corners, about 1 m square and 2.5 to 3.5 m up, painted by the map as before (blue, or amber when a service alert names the stop). On its face is a white bus with a strip of windows and two wheels, standing a little proud of the panel. The pole has a round cap and a little foot. About 280 triangles; one at each of Pullman's 140 stops.
- **Shelter:** 3.9 m wide and 2.5 m tall, open to the road. A gently arched cream roof overhangs the front, with a blue band under its front edge. It stands on four dark posts on a low step, with framed glass at the back and the back half of each end, a wooden bench along the back and a framed blue route map at one end. About 310 triangles.
- Both carry the painted light (warm on top, cool underneath) in their vertex colours.

Nothing is downloaded for the stops any more, so the storybook signs show from the start instead of replacing simple ones a moment later. The Blender files (`assets/stops/` and `public/models/stops/`) and the loader that split them (`modelParts.ts`) are removed, with their rows in `assets/LICENSES.csv`.

## Consequences

- The stops match the rest of the storybook town.
- Changing the stop means changing `stopKit.ts`, checked by `tests/shelters.test.ts` (size, facing, the painted panel and the triangle budget).
