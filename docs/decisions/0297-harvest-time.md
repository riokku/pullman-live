# 0297: Harvest time in the wheat

## Context

The wheat fields are most of what you see beyond town, and nothing ever happened in them. Harvest (late July and August) is the biggest event of the Palouse's year.

## Decision

- In summer a combine works in each of four real fields near town (`src/harvest.ts`), up and down the field's length, trailing dust. It leaves pale stubble with a row of straw.
- The stubble for the whole round is laid once. Each corner knows how far along the round it's cut, so the shader shows only what's been cut so far. The combine is part way through when you arrive, and starts again when the field's done.
- In fall the same fields have round straw bales. Under snow there's neither.
- The fields are ones that never lie fallow (`fallowFrom` repeats the shader's sum), 5 to 42 hectares, and at least 600 m apart.
- In the driving game the combines are solid.

The combine is a new shape of our own, with no maker's name. The invasion game has another, which is downloaded only with that game.

## Consequences

- Which fields are being cut is made up, and it isn't live.
- Each round keeps to the longest clear stretch of a row, so a tree in a field leaves an uncut patch beside it.
