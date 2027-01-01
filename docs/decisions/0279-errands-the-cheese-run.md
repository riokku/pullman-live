# 0279: Errands, starting with the cheese run

## Context

The driving jobs could have happened in any town. Chris wants the game to be "detailed, fun, and genuine to Pullman", and asked for errands: short jobs built on things people here really do.

## Decision

- **The cheese run is a game of its own** in the driving menu: ten tins of cheese stand in the back of the pickup outside Ferdinand's, and a picnic is waiting at Pine Street Plaza, 2.3 km away.
- **The stack sways slowly.** It leans against each corner, so a quick nudge is harmless but a long, fast turn or a crash tips the top tin off. A shorter stack is steadier (`src/drive/cheeseStack.ts`).
- **Tins count for more than speed:** ten points each, and up to 50 for being quick. One to three stars, and the best score is kept in the browser.
- **The way is found by street,** obeying one-way signs, with the trip planner's own route finder, and drawn as a line on the road like the bus game's.
- **Real places, no logos.** Ferdinand's is named in plain words, as Chris agreed, and the tins are plain gold. The picnic and the job are made up.
- The route showed that nobody could drive along College Mall where it runs under the Owen library. Streets now pass under buildings (`src/drive/obstacles.ts`); it's the only place in town where one does.

## Consequences

- More errands can follow the same pattern: a vehicle, a start, an end and something to look after on the way.
- How easily the stack tips was tuned with a pretend driver, so Chris's own drive decides whether it's right.
