# 0265: The Farmer, Snap and Drift

## Context

Combat step two needs a second hero and two more kinds of enemy, so that fights ask for more than one trick.

## Decision

- **Choosing a hero:** both stand on Main Street, each over a card. It works with a finger, mouse, keys or controller, and the last choice is remembered on that device.
- **The Farmer** shares the Cook's rules and buttons, with their own numbers in `src/invasion/heroes.ts`: slower, wider, harder swings of a hay bale. R slams a ripple out along the street, F whips up a whirlwind that gathers everyone in and bursts, the dash is a shoulder barge, and landing from a jump shoves back anyone close.
- **Snap**, a pea pod, keeps its distance and spits three peas along a marked fan. A swing bats them back.
- **Drift**, a thistle, floats out of reach (jump or throw the lid to hit it), then dives at a marked circle and is stuck by the nose, when it takes double.
- Each kind's numbers are in `src/invasion/foes.ts`. The poses read their timings from there, so what you see and what hits you can't drift apart.
- Wave two brings in Snap and wave three Drift, each arriving first in its wave with a line saying what to do.
- Figures come from `tools/invasion/`, as before. The characters' download grows from 114 KB to 326 KB, still only fetched when a fight starts.

## Consequences

- A full fight is still 36 enemies, now of three kinds. Phones never have more than nine out at once.
- A new hero is a set of numbers, a pose file and a card.
