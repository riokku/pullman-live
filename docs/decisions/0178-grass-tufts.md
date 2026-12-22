# 0178: Grass tufts

## Context

The lawns are painted with patches and brush strokes (decision 0059), but from the driver's seat they were still a flat sheet of green beside leafy trees and bushes.

## Decision

- **Tufts near the camera.** Clumps of grass stand up from the lawns within 34 m of the camera on computers and 18 m on phones, shrinking into the lawn with distance so there's no edge to see (`src/grassTufts.ts`). From higher up than that there are none.
- **The ground's own paint.** Tufts are drawn with the ground's material, each with the ground's colour, slope and shadow at its foot. So they match the lawn in every season and at night. They grow only where the ground is green, and sway in the same wind as the trees.
- **Nothing paved.** `src/pavedGround.ts` marks what's laid over the ground in half-metre squares, from the surfaces' own triangles. Anything new laid on the ground must be added with `lay` in `main.ts`, or grass will show through it.
- **After the map appears.** Marking takes about a second altogether, so it's spread over the first frames and doesn't hold up loading. The grass appears when it's done.

## Consequences

- Snow buries the grass. Sports fields have none, as their turf is laid over the ground.
- The ground round the camera is a square of 8 m tiles, and only those that come into range are filled, at most ten a frame.
- The grass must be made after everything is painted on the ground's material, and before the lamplight, which it gets separately.
- The painted daisies and buttercups are still flat, and cars don't flatten the grass.
- Tested in `tests/grassTufts.test.ts`.
