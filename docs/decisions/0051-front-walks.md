# 0051: Front steps and front walks

## Context

Chris asked for the neighbourhoods across town to be polished overnight: houses, sidewalks, shrubs and landmarks. Each storybook house has a front door facing the street (decision 0012), but it stood straight on the grass, a little above the ground, with nothing leading to it. Aerial photos of Pullman's neighbourhoods show a narrow concrete walk from most front doors out to the street. OpenStreetMap has neither the steps nor the walks.

## Decision

- **A step at every front door.** As `src/buildings.ts` builds each one-storey storybook house, it notes where `buildHouse` put the front door (`frontDoor` in `src/houseKit.ts` works it out the same way) and the height of the house's floor. `src/frontWalks.ts` puts a pale concrete block 1.5 m wide and 0.9 m deep in front of the door, up to its sill. Where the door stands more than about 0.4 m over the ground (on a slope), a second, lower step goes in front. A door with a tree trunk where the step would be gets no step.
- **A walk to the curb where there's a clear run.** From the step, a 1.1 m concrete walk runs straight out from the door to the back of the curb, if a street is within 24 m straight ahead. It's left off where a tree trunk, a bush (from the lidar survey) or a building is in the way. Where it meets a driveway on the way out (any part of its width), it stops there, running 0.3 m onto the driveway, which carries on to the street: 14 walks join a driveway that way, and 2 that would meet one right at the step have no walk. That gives about 5,700 steps and 4,000 walks, 12 m long on average.
- **Like the sidewalks.** The walk is scored into 1.2 m squares, with a faint mottle and darker edges, follows the ground the way the streets do, and floats just under the sidewalks and driveways where they meet. Snow lies on the steps and walks in winter, a little thinner than on the grass.
- **Quick enough.** The steps and walks are placed just after the map first appears, in about 80–100 ms, and built in the next frame. Matching the landmarks to their buildings no longer copies a growing list for every unnamed building, which makes it several times quicker for everything that uses it.

## Consequences

- The houses look lived in: a way up to each front door and a path to it from the street.
- The walks are placed by rule, not from the real yards. Some real walks curve or come in from the side; these are always straight out from the door, and join a driveway only where they happen to meet one.
- Apartment buildings aren't given steps or walks yet; their entries open onto their own paths and parking lots.
- The steps and walks are scenery only: drive mode's cars pass over them.
- Tested in `tests/frontWalks.test.ts`: the door on the wall facing the street, only houses noting a door, the walk reaching the curb, stopping at a driveway it meets, left off with no street ahead or something in the way, and the steps reaching the sill.
