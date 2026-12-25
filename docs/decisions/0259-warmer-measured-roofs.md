# 0259: Measured roof colours, warmed a little

## Context

Decisions 0248 and 0251 gave the houses on three hills their real roof colours from the aerial photo. Most real roofs are grey, so whole hills looked cold beside the warm, golden town (`docs/storybook-style.md`). We asked Chris whether to warm them a little or keep them true to the photo; Chris left the choice to us.

## Decision

- **A slight golden tint.** `src/warmRoof.ts` warms each measured roof as it's read: up to 5% more red and 9% less blue. The greyer the roof, the more of this it gets; a roof with a strong colour of its own gets none.
- **Lightness stays.** Each roof is as light or dark as in the photo, so neighbours still differ as they really do.
- **Colours from street photos stay.** Only colours measured from the air are warmed, not those written down by hand.
- **The measured data is untouched**, so the tint can be changed or dropped in one line.

We first tried twice as much. Grey roofs turned plainly brown, which no longer matched the photo.

## Consequences

- Hills measured later are warmed the same way without extra work.
- The roofs on the map are slightly warmer than in the aerial photo, on purpose.
