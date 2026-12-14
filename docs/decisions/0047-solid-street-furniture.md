# 0047: Downtown's street furniture is solid in drive mode

## Context

Downtown Main now has lamp posts, benches, bike racks and litter bins (decisions 0036, 0040, 0043 and 0044). They were scenery only: in drive mode the car drove straight through them, as if they weren't there. The car already bumps off buildings, big trees and buses, and knocks over small made-up things such as fences, mailboxes and wheelie bins (decision 0031).

## Decision

- **Solid, like a wall.** Real lamp posts, benches and racks are bolted down, so the car bumps off them the way it bumps off a building: it stops just touching, bounces back, shakes and can dent. A glancing blow slides along with sparks, as along a wall. They don't fall over, and the tractor can't flatten them.
- **Circles, the same as the car's body.** `src/drive/streetFurniture.ts` turns each thing into one or a few circles: a lamp post is its 0.3 m iron foot, a bench is three circles along its 1.8 m length, a hoop is one circle (two when a bike is locked to it, one at each wheel), and a bin is its 0.28 m round body. They are filed by grid square so the car only checks the ones near it.
- **Low things only.** A car flying high off a crest sails over them, as it does over fences.

## Consequences

- Driving onto downtown's sidewalks now means steering round the furniture.
- Whether some of these should be knockable instead (the bins, say) is open for Chris to decide; changing a kind is a small change in the drive-mode rules.
- The street trees downtown were already solid or knockable by size, through the forest's trees.
- Tested in `tests/streetFurniture.test.ts`: every lamp post, bench, rack and bin has its circles, a car is pushed straight back out of a lamp post, a bench is solid along its length and no further, none of it sticks out into Main's roadway, and the rest of town is clear.
