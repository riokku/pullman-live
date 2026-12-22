# 0193: Crisper railings from across the street

## Context

The apartments' open railings (decision 0184) cut their gaps by leaving out whole pixels. From across a street the uprights are about a pixel wide, so the gaps had to close early, and the railings looked like solid boards again.

## Decision

- The railings use the winter haze's soft blending (decision 0189): each pixel has several samples, and the shader covers as many as the uprights, posts and bottom rail would. From afar that is an even, see-through veil.
- The blending settings move to `src/softCover.ts`, shared by both.
- Where a screen can't do this, the railings keep the old way.

## Consequences

- Nothing needs sorting, and there are no new triangles or draws.
- A little noise hides the steps between the few levels of see-through. It can be seen as fine grain when enlarged.
- Tested in `tests/softCover.test.ts`.
