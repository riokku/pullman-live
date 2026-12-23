# 0227: The ground is drawn only where it's in view

## Context

The land, streets, curbs, sidewalks, paths, bridges and other things that cover the ground are each one mesh for the whole town. So every frame the graphics card was sent all of them, even for a look at one corner. On phone settings a view of one junction was 2.9 million triangles, more than half of them out of sight, and every new park or shop adds more. Trees (0179) and buildings (0180) were already drawn in blocks.

Cutting these the same way, into separate blocks, would have meant thousands of things to draw one by one when zoomed out, as there are about twenty such meshes.

## Decision

- `src/groundBlocks.ts` keeps each mesh whole but puts its triangles in order, 250 m block by block, along a curve on which neighbouring blocks are mostly next to each other (a Hilbert curve).
- Every frame, for each mesh, it finds the blocks in view and draws the stretches of the list they fill: at most eight, joining over small gaps. A view of the whole town is one stretch.
- The numbers aren't copied: every stretch reads the same ones. Only the order of the triangles is a new list, because the driving code holds on to the streets' old one.
- Meshes that cast shadows are left whole, as something out of view can throw a shadow into it. So are those under 8,000 triangles.

## Consequences

- Drawn both ways at the same instant, six views from street level to the whole town match on every pixel.
- On phone settings, a junction went from 2.9 to 1.0 million triangles, a residential street from 3.2 to 1.3 million and a view across town from 3.6 to 2.0 million.
- On a laptop's built-in graphics, by the card's own timer, those three views took 34%, 22% and 14% less time to draw. Finding what's in view takes about 0.2 ms a frame. It hasn't been timed on a real phone.
- A view of the whole town gains nothing.
- Putting them in order adds about a quarter of a second to loading on that laptop, two thirds of it before the map shows.
- Anything laid with `lay` in `main.ts` gets this by itself. Other big ground pieces need `groundBlocks.add`.
- Things repeated many times, such as bike racks and hydrants, are still drawn whole. They're the next biggest.
