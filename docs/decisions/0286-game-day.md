# 0286: Game day

## Context

Home football games are the biggest days of the year in Pullman, but the town looked the same on them as on any other. Chris chose real home games shown automatically, plus a button for any day.

## Decision

- **Real dates, kept by hand.** The home games are a short list in `src/gameDay.ts`. The day starts at 8 am in Pullman and lasts until midnight. For 2027 it has the three announced so far:

| Date | Against | Source |
| --- | --- | --- |
| August 28 | Washington (the Apple Cup, moved from September 18) | wsucougars.com, October 26, 2026 |
| September 4 | Idaho | fbschedules.com |
| September 11 | Kansas | wsucougars.com, January 24, 2025 |

- **A Game day button** on the map turns it on or off and flies to the stadium. `?gameday=on` in the address does the same for the driving game.
- **Fans sit on the real stands.** The seats are found by measuring the stadium model, row by row, and keeping what slopes like a stand. About 9,000 fans on a computer and 3,200 on a phone, all drawn at once.
- **Tailgates use empty spaces in the real parking lots** within 420 metres. They're solid to drive into, and gone when game day is over.
- Crimson and gray, but nothing we add carries a WSU logo. (Changed by decision 0289: the fans' gear now does.)

## Consequences

- Someone has to add the dates each year. The 2027 conference games hadn't been announced when this was written.
- If a game moves, the list is wrong until it's changed.
- The fans are simple shapes, made to be seen from across the field.
