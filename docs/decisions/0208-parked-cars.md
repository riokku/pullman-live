# 0208: Parked cars

## Context

The parking lots were empty at every hour. Only buses are live (CLAUDE.md), so parked cars are decoration, but they should look like Pullman's: the right number, in the right lots, in the right colours.

## Decision

- A car can stand in any painted space, between two neighbouring lines (`src/parkedCars.ts`), clear of trees, posts, islands, buildings and paths.
- How full a lot is comes from aerial photos (Esri World Imagery), looked at and never copied. Twelve places were judged by eye (`LOT_FULLNESS`): the North Fairway Road lot is about 60% full, the lower rows on Forest Way nearly half, the South Grand shops about 15%, the big store on the north side under 10%, the one on the south side half full by the shop and nearly empty beyond. Every other lot gets 33%, a middling guess.
- Cars bunch up in patches rather than spreading evenly, as they do in the photos. Nearly all are white, silver, grey or black, with the odd red or blue one. About 1 in 7 is backed in; the photos aren't sharp enough to check that.
- They're the traffic's own three shapes. Within 50 m (30 m on phones) they're drawn in full, then simply, then as plain blocks past 200 m (110 m on phones). They're shared out again only when the camera has moved 6 m.
- A soft dark patch under each grounds it, as the sun's shadows are too coarse for something so low. Snow lies on their roofs and bonnets.
- They're solid in the driving game. Phones get half as many.

## Consequences

- About 3,900 cars on computers. In a view over the Fairway lot, drawing them made no difference that could be told from the usual wobble between frames. Not measured on a phone.
- The photos show one moment, so the lots are as full at midnight as at noon.
- Cars parked along the streets aren't included.
