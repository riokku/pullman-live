# 0376: Stickers for the food fight

## Context

The scrapbook has a sticker for every driving job (decision 0353), but a food fight was forgotten as soon as it was won. With five places to fight there was no reason to try them all, or to go back to one.

## Decision

- **One sticker for each place,** earned by winning there. It's gold if you win without being knocked down once.
- **Shown in the fight itself:** on the screen when you win, and from then on in the corner of that place's card. It's in the scrapbook too, with your best beside it.
- **Your best** is the win with the fewest knock-downs, and then the quickest. Either hero counts.
- The rules are in `src/invasion/wins.ts`. A new place needs a name and a picture there, or the code won't build.
- As before, it's kept in your browser only.

## Consequences

- Fights won before this don't count, because nothing was kept of them.
- "Never knocked down" is a first guess at what's hard enough for gold.
