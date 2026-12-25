# 0267: Models carry their version

## Context

The offline helper kept the first copy of every model it saw and never asked for a newer one, although models keep their file names when they're remade. Returning visitors saw old buildings and people, and on 2026-12-25 the fight wouldn't open for them: new code looked for the Farmer in an old file. Checks always started with an empty browser, so they missed it.

## Decision

- As the site is built, each file in `public/models/` gets a short code made from its contents. `src/modelVersions.ts` adds it to the address of every model as it loads.
- The offline helper stores models under that full address, so a stored copy is always the right one, and forgets old versions once the new site has loaded.
- If the fight can't load, the start screen says so.

## Consequences

- The first visit after this change downloads every model afresh; after that, only those that have changed.
- Changes to models are checked as a returning visitor too, with an older copy of the site already stored.
