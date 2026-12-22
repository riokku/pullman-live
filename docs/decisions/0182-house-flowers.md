# 0182: Flower beds and window boxes

## Context

With solid woodwork (decision 0181) the houses looked finished, but they still met the lawn at a bare stone wall. The map and the lidar survey don't record gardens, so any flowers are invented.

## Decision

- **Beds by rule.** About half the houses (3,286) get a stone-edged bed along the front wall, either side of the door (`src/houseFlowers.ts`). About a third (2,220) get window boxes on the front windows, some of them houses with a bed too. The seeded generator picks them, so every visitor sees the same gardens.
- **Off everything the map knows.** A bed keeps clear of streets, walks, driveways, garage doors, buildings, and the surveyed trees and bushes. Beds are planned once all of that is in place, a few milliseconds a frame. The grass tufts are then cleared from under them.
- **Through the year.** Tulip and daffodil colours in spring, a cottage garden in summer, rusts and golds in fall. In winter the beds die back and snow buries them, but the window boxes keep evergreens with red among them.
- **Only near the camera,** on the same houses as the woodwork, and shrinking away with distance. The flowers nod in the same wind as the trees.

## Consequences

- With and without them, a street view took the same time to draw, on a laptop and with phone settings.
- These are decoration, not a record of real gardens.
- Anything new laid on the ground with `lay` before the beds are planned keeps them away; something laid later could overlap one.
- Cars drive through the beds without flattening them.
- Tested in `tests/houseFlowers.test.ts`.
