# 0048: Driveways beside the houses

## Context

Chris asked for the neighbourhoods across town to be polished overnight: houses, sidewalks, shrubs and landmarks. Aerial photos of Pioneer Hill, Sunnyside Hill, College Hill, Military Hill and West Pullman all show a driveway beside nearly every house, but in the map the houses stood on unbroken lawn. OpenStreetMap has only about 115 of Pullman's driveways, so the map data can't place them.

## Decision

- **Placed by rule.** `src/driveways.ts` gives each storybook house (decision 0012) whose front faces a street within 16 m a straight, 3 m wide driveway out to the back of the curb:
  - first beside the house, 0.5 m past the end of the front wall away from the front door, running back along the side of the house as far as the side yard is clear (2 to 8 m past the front wall), as on the older streets;
  - else past the other end of the front wall;
  - else, on a front wall at least 7 m long, up to the far end of the front wall, where a garage would be, as on the newer streets.
- **Kept off what's really there.** A driveway never crosses a building, never runs within 0.6 m of a tree trunk the 2024 lidar survey found (decision 0023) or one of downtown's street trees, and never covers a bush the survey found, so the real trees and bushes decide which side it goes on, or whether there is one. Houses with an alley or mapped driveway within 4 m, garages and sheds under 45 m², and houses right on the street get none. Driveways don't lie on top of each other.
- **Drawn as concrete.** One surface for the whole town, hugging the ground the way the streets and front walks do (rows of points across each driveway, lifted over any fold in the ground between its edges, so the grass can't poke up through its middle), in pale concrete with a joint every 3 m and a faint darker patch down the middle where cars stand. Snow covers it in winter. About 3,500 driveways, worked out just after the map first shows (about a quarter of a second), so they don't slow the first view.

## Consequences

- The neighbourhoods read as lived-in streets, with a way from each street to most houses, as in the photos.
- The spots are approximate. A real driveway may be on the other side of the house; changing one means changing the rule, not a list. Driveways are now concrete, asphalt or gravel (decision 0055).
- About 40% of the buildings drawn as storybook houses have no driveway: garages and sheds, houses set far back from a street or not facing one, and houses with trees, bushes or other buildings on both sides.
- A driveway that runs up to the front wall meets a garage door there where the wall has room for one (decision 0056).
- Drive mode's cars drive over the driveways like the rest of the ground.
- Tested in `tests/driveways.test.ts`: how many houses get one, the same every time, from beside a house to the back of a curb, out of buildings, clear of the trunks and bushes, not on top of each other, a surface that faces up and follows the ground, and stays over a ridge between its edges.
