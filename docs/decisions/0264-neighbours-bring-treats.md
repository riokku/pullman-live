# 0264: Neighbours bring treats between waves

## Context

The combat plan promises three silly power-ups, with a choice of one after each of the first two waves.

## Decision

- Nan, the barista and the mechanic, who already live in the town's cast, pop up on the street and hold their treats out. You take one by walking up to it, so there's no menu and no extra button on any device.
- The next wave waits until you've chosen. The second time, only the two you haven't had are offered.
- **Sweet peas:** a bonk ties the enemy, and anyone beside it, up in vines for a second or two.
- **Double espresso:** you run about a sixth faster, have three dashes and get them back sooner.
- **Bouncy spring:** whoever you knock flies about a third faster, so they bowl over more.
- Treats last until the fight ends, even if you're helped up. A new fight starts without them.
- The treats and vines are built from simple shapes in `src/invasion/neighbours.ts`, so there's nothing more to download but the townspeople, which the map already uses.

## Consequences

- There's now a pause between waves for as long as you like.
- The view swings round to face the neighbours, one of the few times it moves by itself.
