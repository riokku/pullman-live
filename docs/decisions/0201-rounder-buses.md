# 0201: Rounder, painted storybook buses

## Context

The buses (decision 0025) were flat-sided boxes with plain dark windows and faceted wheels. Beside the rounder cars (decision 0196) they looked like plastic blocks, and the front wheel cut through the front door.

## Decision

- **Same method as the cars:** the bus uses their curved surfaces, streaky glass, wheels and road dust (`src/carSurfaces.ts`, `src/carKit.ts`), and `carFinish`, so the brush strokes move with the bus.
- **The body** is sides and ends with the windows and doors set into them, round upright corners and real wheel openings, under a cream roof with a soft round edge.
- **Details:** a two-pane windscreen with wipers, a dark destination sign with an amber scribble instead of letters, rimmed headlamps, turn signals, louvres over the engine, glass doors with rails, and mirrors like ears. No transit logos.
- **The front axle moved back 0.65 m**, behind the front door, as on a real city bus.
- Unchanged: its size to within a few centimetres, the route's colour, and the heading arrow on the roof (Chris asked for it).

## Consequences

- About 4,500 triangles, up from about 1,800. All buses share the one shape. Twelve extra buses in view made no difference that could be told from the noise on the development laptop.
- Dust shows on the wheels, bumpers and trim but not on the route's colour, which must stay true.
- The buses are still unlit at night, and their wheels don't turn yet. Those come next.
- Tested in `tests/busModel.test.ts`: size, facing, doors clear of the wheels, and no surface inside out.
