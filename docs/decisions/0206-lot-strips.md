# 0206: Planted strips in the parking lots

## Context

The big lots were bare asphalt with trees standing in the parking spaces. A first try put a small curbed bed round each tree. Aerial photos showed that isn't what's there: the real lots have long planted strips between back-to-back rows, wide rounded ends, and few single beds.

## Decision

- The strips and beds are traced by hand from aerial photos, a file for each place in `src/sites/`: the lot on North Fairway Road and the stepped lots on Forest Way first, then the new lot in the research park, the campus lot by the hedge, the big store lot on the south side and the lots round the big building on the north side, then seven more (two in the research park, a north side office, the store by the garden yard, the school, the long lot by the creek and the golf course), then twenty smaller ones all over town. The photos (Esri World Imagery, and the USGS's NAIP for the Fairway lot) were only looked at, never copied, as in decision 0171.
- Traced points are kept half a metre clear of the drawn streets and lanes. Some lanes are drawn wider than they are, so a few beds are up to about 3 m narrower or further over than in the photos.
- Spaces beside an island are moved out to end at its curb, and no space line crosses one. This applies to the shops' islands too. One or two lines left on their own beside an island aren't painted.
- A curb has a point wherever it crosses a fold in the ground's mesh, as the top inside it does, so neither pokes through the other. The islands are nudged towards the camera a little more than the lots are; otherwise the asphalt covers them in a wide view.
- A surveyed tree within 3.5 m of a planted island moves onto it: the survey marks the top of the crown, which can lean over the cars. Trees on islands are drawn however small they are.
- Surveyed bushes move the same way. Any left out on the asphalt of a traced lot are taken away; the photos show nothing there.
- Footpaths are drawn in front of the lots' asphalt, which used to hide parts of any path running along a lot's edge.
- The Fairway lot's outer lane isn't marked as a parking aisle in OpenStreetMap, so its rows are traced as aisles.

## Consequences

- The lots still untraced mostly have nothing to trace, only paint or gravel. Among them: the lot beside Beasley Coliseum is already mapped with its strips cut out, and the one with the most trees left (by x 690, z 315) is a works yard with no islands. The patches at the row ends in the lot by x 1820, z -267 look flat in the photos, so they were left out.
- Spaces are painted square to the lanes in every lot, though they slant in the photos of several, such as both south side store lots and the south side overflow lots.
- An island can't cross a lane, so the school's pale walk stops at each lane and carries on beyond it.
- What's planted is a guess where the photos were taken with the leaves off: grass where it looks green, bark where it looks brown.
- The photos are a snapshot; a lot rebuilt since won't match.
