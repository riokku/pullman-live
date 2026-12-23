# 0219: WSU's malls, plazas and walks paved in their true shapes

## Context

Glenn Terrell Friendship Mall is about 20 m wide and paved from wall to wall. The map drew it as a 5 m strip of concrete through grass, because OpenStreetMap only holds the line people walk along. The other plazas had the same problem.

## Decision

- **Traced by hand.** Each place is a site file in `src/sites/campus-*.ts`: outlines of what is brick, pavers, stone or concrete, drawn over the aerial photo, plus the steps, seat walls, lamps, benches, bins and trees. The materials come from photos in WSU's 2025 design guidelines, its book on campus buildings and Wikimedia Commons (looked at, not copied).
- **One pattern for all paving** (`src/campusPaving.ts`). The joints are drawn by the shader, so they're crisp up close and fade far away. All the paving is three meshes at most.
- **What stands on it** is in `src/campusGrounds.ts`. The mall's lamps have acorn globes that light up at night, and plain crimson banners: no WSU logo.
- **Old strips are only hidden.** Where the paving covers a mapped path, the strip isn't drawn, but people still walk the whole path.
- **Trees move to their real places.** The nearest surveyed tree (within 5.5 m) keeps its size and moves. Survey trees and bushes left on bare paving are taken away.
- **Broad steps climb at once, then run level**, because the map's ground is too coarse to show a short bank.

## Consequences

- To add a place, add a file. `tests/campusGrounds.test.ts` checks that outlines don't cross themselves or a street, and that nothing stands inside a building.
- Not drawn yet: the bollards on Library Road Mall, and the steps down to the lawn south-west of Thompson Hall, whose exact place the photos didn't settle.
- Guesses, where the photos were in shade: the mall's edge along College Hall, and the beds in front of Wilson-Short Hall. The lamps round Bryan and Thompson halls stand only roughly where the photos show them.
