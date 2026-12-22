# 0195: Snow on the curbs and low walls

## Context

When it snowed, the curbs and concrete walls stayed bare, so they stood out as beige strips in a white street. Only the stone walls' caps turned white, all over, sides and undersides too.

## Decision

- The painted concrete (decision 0190) already knows where the top of each curb, wall and cap is. Snow lies there, hangs a little way over the edges, unevenly, and is knocked off here and there.
- The caps use the same snow, in place of their own.
- The stone faces and wooden fences are unchanged.

## Consequences

- Two noise lookups more for each pixel of concrete, only while it snows. No new triangles or draws.
- Tested in `tests/paintedConcrete.test.ts`.
