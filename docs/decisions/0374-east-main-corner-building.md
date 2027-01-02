# 0374: The building missing from East Main and Spring Street

## Context

Chris asked for the plain buildings on East Main to be finished. Between the Armory and the turn to Spring Street our map had an empty lawn. The aerial photo and the 2024 lidar both show a small building there, about 13 m by 8 m, with pitched roofs. OpenStreetMap doesn't have it.

## Decision

- **It's added** in `src/buildingFixes.ts`, with its outline measured from the lidar. If someone maps it later, theirs is used instead.
- **The house builder draws it**, so it needs no model. Its two roofs are written in `FACTS` in `src/houseSurvey.ts`. Until now only houses in the measured list could have a shape there; now one that isn't in the list can too.
- **Its drive and its paved corner** are in `src/sites/east-main-corner.ts`.
- **It has no name.** We couldn't find out who uses it.

## Consequences

- Its walls' colour, doors and windows are a guess; its roof's colour is read from the aerial photo.
- The building should be added to OpenStreetMap, so that everyone has it.
