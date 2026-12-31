# 0280: Move-in day, and a menu of errands

## Context

The cheese run (0279) was the first of four errands. Every August, College Hill fills with students hauling furniture up its steep streets.

## Decision

- **Move-in day** loads the pickup with a sofa, two boxes, a beanbag and a houseplant, and climbs from downtown to C Street: 1.4 km, 59 m up.
- **Hills count.** The slope pulls the load backwards, on top of pulling away and cornering. The cheese run leaves hills out, since the cab holds the tins on the way down.
- **Things fall from the top:** the houseplant first and the sofa last. Each is worth 20 points, so a full load is worth 100, the same as the cheese.
- **One game, several errands.** The driving menu has one 📦 Errands button, and a row of errands where the cars usually are. Each errand keeps its own best score.
- The house on C Street and the student are made up.

## Consequences

- The two loads share their rules (`src/drive/loadStack.ts`) and drawing (`src/drive/truckLoad.ts`); an errand only sets how steadily its load stands.
- Only one load is drawn at a time, a handful of shapes, so phones have little more to do.
