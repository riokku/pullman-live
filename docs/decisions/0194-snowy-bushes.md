# 0194: Snow caps on the evergreen bushes

## Context

When it snowed, evergreen bushes were mixed a third of the way to white. They looked like grey-green stones. The evergreen trees had the same fault until decision 0133.

## Decision

- The bushes keep their winter green. Snow lies on what faces the sky, with a ragged edge from the painted finish's noise, thinning out down the sides (`snowyBushes` in `src/snowyBoughs.ts`).
- It has the trees' snow colour and thickness, and covers the leaf sprays near the camera too.
- Leafy bushes are unchanged: they're bare in winter (decision 0130).

## Consequences

- One noise lookup more for each bush pixel, only while it snows. No new triangles or draws.
- Tested in `tests/snowyBoughs.test.ts`.
