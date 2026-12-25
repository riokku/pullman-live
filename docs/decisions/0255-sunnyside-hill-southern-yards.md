# 0255: Real driveways and yards on the southern half of Sunnyside Hill

## Context

Decision 0253 traced Sunnyside Hill's yards as far south as 1,100 m below the middle of our map. The rest still had driveways placed by rule.

## Decision

- **Traced the same way.** `src/yards/sunnysideSouth.ts` adds 460 driveways and parking strips, 37 front walks, 60 lots, pads and bare yards, 11 hedges and two swimming pools, from that line to the hill's southern edge, including the farms along South Grand Avenue, Cole Valley Road and Harms Road. The photos were only looked at; none is in the project.
- **Driveways reach our streets.** Our streets are often narrower than the real ones, so driveways that stopped short were carried on to them.
- **Corral Court has its turning circle.** OpenStreetMap doesn't mark it, so `src/sites/corral-court.ts` does, through a new `turns` list in the hand-made site fixes. It's drawn like every other round street end.
- **No tree moves into a wall or a doorway.** A tree or bush on a traced driveway moves to the nearer side unless a wall or front door is there; then it takes the other side, or stands right at the driveway's edge. A test checks every one that moves.
- **Two doors have their steps back.** Decision 0253 cost two high doors their steps: one to a moved tree, one to a walk traced too close to the wall.

## Checked against photos

Our map was put beside Esri's aerial photo, block by block at full size. The steps of every front door in town were compared with main: two gained steps (those above) and none lost them.

## Consequences

- Still guesses: 45 houses hidden by trees or shadow keep the rule's driveway. In shade, widths are good to about half a metre, and asphalt and gravel are hard to tell apart.
- Garage doors are judged from a wide concrete drive running square into a house. 16 of these garages have no door, mostly because our own front door stands on that wall.
- In the mobile home park only the parking strips clearly seen in the photo (about 25) are drawn; the other homes have none.
- Shops and offices on South Grand Avenue aren't traced.
- Ten high doors here still stand on a block without steps, as before.
- Buildings missing from OpenStreetMap, such as new houses and a few garages, have no yards.
