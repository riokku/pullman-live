# 0392: Sidewalks along both sides of the streets near campus

## Context

OpenStreetMap doesn't say which side of most College Hill streets has a sidewalk, so the map guesses: a side with enough buildings along it is in town and gets a curb and sidewalk. Near campus a few big buildings fill a whole block, which isn't enough of them to pass. Linden Street had no curb at all, and Oak, California, Ruby and Colorado Streets had one on one side only.

## Decision

- Aerial photos (looked at, never copied) show a curb and sidewalk along both sides of 11 stretches of 10 streets. `src/surveyedSidewalks.ts` lists them, and they're noted on the map just after it loads.
- Where OpenStreetMap does say, that stands.
- Kamiaken Street's hillside below Maple Street stays bare: the photo shows a railing and no sidewalk.

## Consequences

- Everything that follows the curbs (the rounded corners and shovelled snow, for example) follows these too.
- The guess stays as it is for the rest of town. Loosening it would put sidewalks along country roads.
- A strip of grass between curb and sidewalk, which some of these streets have, isn't drawn.
