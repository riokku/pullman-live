# 0196: Rounder, painted storybook cars

## Context

The cars built in code (decision 0026) were still boxy close up: sharp slabs, faceted wheels and flat windows. You see them closest of all in the driving game. They needed the charm of toy cars in a picture book, without changing which cars there are, their sizes, colours, handling, seats, lamps or wheels.

## Decision

- **The body is one skin** (`src/carBody.ts`), drawn from cuts across the car: wings swell over the wheels, the wheel arches are real openings, and the ends are rounded. A pickup's bed is sunk into it.
- **Curves shade smoothly and panels meet at crisp edges.** Each shape carries its own shading directions (`src/carSurfaces.ts`), where before every triangle was lit flat. Dents keep them: corners that shaded as one still do once bent.
- **Details:** bumpers that wrap round, rimmed lamps, a grille, door seams, handles, mirrors, wipers, hubcaps and number plates with a painted scribble rather than letters. No makes, no logos.
- **Paint:** lighter on top, darker at the sills, a little dust low down. Windows run from teal to sky blue with a soft slanting streak, all in the corner colours, with no picture files.
- **Brush strokes run along the car and move with it** (`carFinish`). The town's finish stays put in the world and changes with every flat facet, so it slid over moving cars and showed the facets.
- **Far traffic is simpler.** Past 80 m a car is drawn with a simple shape of the same size and colours (`src/carDetail.ts`, the same idea as the people).

| Triangles | Before | Close up | Past 80 m |
| --- | --- | --- | --- |
| Traffic car | about 1,350 to 1,400 | about 2,900 to 3,100 | about 700 to 800 |
| Taxi, hatchback, pickup you drive | about 1,550 to 1,800 | about 3,900 to 4,300 | |
| Tractor | about 1,370 | about 4,000 | |

The cars you drive cost more than twice as much as before: there is only ever one, and shorter panels let its lamps, grille and checks bend with the body instead of sinking into it.

## Consequences

- Traffic close up costs a bit over twice as many triangles, but most cars on the map are past 80 m and cost about half what they did.
- Dents now roll in soft waves instead of moving each corner its own way, which tore small parts such as the grille.
- Cracks follow the slope of the windscreen. A side window's cracks are on the front door's window only.
- Every car is as long as it was, bumper to bumper, so bumping, scaling and lamps are unchanged (checked in `tests/carModels.test.ts`).
