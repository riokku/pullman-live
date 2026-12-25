# 0263: The Cook's pot lid and soup

## Context

The combat plan gives each hero a special and an area move. The Cook only had the ladle. The rest of step two (the Farmer, Snap, Drift, power-ups) builds on the same buttons.

## Decision

- **Pot lid (R, Y on a controller):** hops between up to six enemies, hitting each once, then comes back to hand. It does little harm but stops a wind-up or a roll. Ready again 2.6 seconds after it's caught. Its rules are in `src/invasion/lid.ts`.
- **Soup (F, LT on a controller):** lands where you aim and stays 5.5 seconds. Anyone who treads in it skids off and bowls over whoever's in the way. Ready again after 9 seconds.
- Neither costs anything, so there's nothing to save up. Two badges fill as each gets ready; on phones the buttons themselves do.
- Each button means the same for every hero: `special` and `area` in the rules, whatever the move is.
- The flying lid is cut from the Cook's own model, so there's nothing more to download.
- The soup is carrot orange with bits of vegetable in it, so it never looks like anything nastier than lunch.

## Consequences

- Phones now have five buttons. The two new ones are smaller and further from the thumb.
- The Cook is stronger, and the waves haven't been made harder. That waits for Snap and Drift, when all three waves get rebalanced.
