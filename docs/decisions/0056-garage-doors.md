# 0056: Garage doors where a driveway meets the front wall

## Context

Where there's no room for a driveway beside a house, decision 0048 runs it straight up to the far end of a front wall at least 7 m long, where a garage would be. But the house kit drew no garage door, so those driveways (about 840 of them) ended at a window. Chris chose to add a painted garage door "only when the driveway reaches a wide, plain wall of the house. Narrow or busy walls stay as they are."

## Decision

- **Where.** `src/garageDoors.ts` puts a garage door where each of those driveways meets the wall, centred on the driveway, on one-storey storybook houses (the ones with a front door on that wall, decision 0051). The driveway now remembers the wall it runs up to.
- **Only with room.** The door is 2.5 m wide. Where it would cut through a window, it widens (up to 3 m) to cover that window whole, so the window looks replaced, not half hidden. It's left out where it would come within 0.4 m of the front door's frame or of the wall's corner, or need to be wider than 3 m, and on steep lots where the ground under it falls so far below the floor that the door would be over 4 m tall. About 650 houses get one.
- **Look.** A cream door of four sections with a row of four little dark windows across the top section, in a pale painted frame, from the driveway up to just above the tops of the windows' frames. All the doors are one instanced shape, each stretched to its door's width and height.

## Consequences

- The driveways that run up to a house now end at a garage door, as on the newer streets.
- The doors are approximate, like the driveways: a real house may have its garage elsewhere, or none.
- The door stands just proud of the wall and covers the window behind it rather than taking it out of the house, so the house kit is unchanged apart from sharing how it spaces a wall's windows (`houseSlots`).
- On sloping ground the door reaches down to the driveway, so it's taller than a real one there.
- Tested in `tests/garageDoors.test.ts`: centred on the driveway, covering any window it would cut through, no wider than 3 m, clear of the front door and the corners, only where a driveway runs up to a one-storey house's front wall, and a light shape. `tests/driveways.test.ts` checks those driveways remember their wall.
