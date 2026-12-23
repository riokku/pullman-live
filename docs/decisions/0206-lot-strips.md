# 0206: Planted strips in the parking lots

## Context

The big lots were bare asphalt with trees standing in the parking spaces. A first try put a small curbed bed round each tree. Aerial photos showed that isn't what's there: the real lots have long planted strips between back-to-back rows, wide rounded ends, and few single beds.

## Decision

- The strips in the two places with the most trees are traced by hand from aerial photos: the lot on North Fairway Road and the stepped lots on Forest Way (`src/sites/fairway-road-lot.ts`, `src/sites/forest-way-lot.ts`). The photos (Esri World Imagery, and the USGS's NAIP for the Fairway lot) were only looked at, never copied, as in decision 0171.
- Traced points are kept half a metre clear of the drawn streets, whose mapped lines are up to a metre off the photos.
- Spaces beside an island are moved out to end at its curb, and no space line crosses one. This applies to the shops' islands too.
- A surveyed tree within 3.5 m of a planted island moves onto it: the survey marks the top of the crown, which can lean over the cars. Trees on islands are drawn however small they are.
- Surveyed bushes move the same way. Any left out on the asphalt of a traced lot are taken away; the photos show nothing there.
- The Fairway lot's outer lane isn't marked as a parking aisle in OpenStreetMap, so its rows are traced as aisles.

## Consequences

- About 140 of the 575 trees in parking lots now stand in the right kind of place. The other lots still have trees in bare asphalt until they're traced.
- What's planted is a guess where the photos were taken with the leaves off: grass where it looks green, bark where it looks brown.
- The photos are a snapshot; a lot rebuilt since won't match.
