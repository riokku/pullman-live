# 0307: The farmers' market

**Context.** Chris asked for town life that changes with the season. Pullman has a real weekly event we can show when it's really on.

**Decision.** The Pullman Farmers Market sets up beside the Brelsford WSU Visitor Center on Wednesdays from 3:30 to 6:30 pm, mid-May to mid-October, by Pullman's clock. A **Market** button sets it up on any day, as Game day's does, and so does `?market=on` in the address.

- **Source.** The day, hours, season and place are from WSU's events calendar (<https://events.wsu.edu/event/pullman-farmers-market/>) and LocalHarvest (<https://www.localharvest.org/pullman-farmers-market-M51374>). They should be checked each spring: they're in `marketOn` in `src/market.ts`.
- **What's invented.** The stalls, signs and people. They show the kinds of thing sold there, not real vendors, and there's no market logo. The listings don't say exactly where stalls stand, so they're on the lawn beside the building.
- **Parts.** `src/market.ts` has the rules, `src/marketPicture.ts` the drawing. `src/crowd.ts` is townspeople at an event, in their ordinary clothes, for other events to use.

**Consequences.**

- Nothing is built until the market's first needed, so it costs nothing on other days.
- Phones get fewer shoppers.
- Cars can't drive through the stalls.
