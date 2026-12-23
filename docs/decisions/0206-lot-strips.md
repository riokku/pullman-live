# 0206: Planted strips in the parking lots

## Context

The big lots were bare asphalt with trees standing in the parking spaces. A first try put a small curbed bed round each tree. Aerial photos showed that isn't what's there: the real lots have long planted strips between back-to-back rows, wide rounded ends, and few single beds.

## Decision

- The strips and beds are traced by hand from aerial photos, a file for each place in `src/sites/`: the lot on North Fairway Road and the stepped lots on Forest Way first, then the new lot in the research park, the campus lot by the hedge, the big store lot on the south side and the lots round the big building on the north side, then seven more (two in the research park, a north side office, the store by the garden yard, the school, the long lot by the creek and the golf course), then twenty smaller ones all over town. Last, every other lot with ten or more spaces was looked at, and the islands that clearly show were traced: about 175 in 52 lots, among them the lower lots on Forest Way and the big shops' lots on the south side. A place with only a few shares the file `small-lot-ends.ts`. The photos (Esri World Imagery, and the USGS's NAIP for the Fairway lot) were only looked at, never copied, as in decision 0171.
- Traced points are kept half a metre clear of the drawn streets and lanes. Some lanes are drawn wider than they are, so a few beds are up to about 3 m narrower or further over than in the photos.
- Spaces beside an island are moved out to end at its curb, and no space line crosses one. This applies to the shops' islands too. One or two lines left on their own beside an island aren't painted.
- A curb has a point wherever it crosses a fold in the ground's mesh, as the top inside it does, so neither pokes through the other. The islands are nudged towards the camera a little more than the lots are; otherwise the asphalt covers them in a wide view.
- A surveyed tree within 3.5 m of a planted island moves onto it: the survey marks the top of the crown, which can lean over the cars. Trees on islands are drawn however small they are.
- Surveyed bushes move the same way. Any left out on the asphalt of a traced lot are taken away; the photos show nothing there.
- Footpaths are drawn in front of the lots' asphalt, which used to hide parts of any path running along a lot's edge.
- The Fairway lot's outer lane isn't marked as a parking aisle in OpenStreetMap, so its rows are traced as aisles.

## Consequences

- The lots still untraced have nothing to trace, only paint or gravel, or something the photos don't settle. Left out on purpose: painted hatching, flat concrete pads for bins, patches that look flat at a row's end, beds hidden under a tree's crown, and beds a drawn lane runs through or squeezes to nothing (two at the row ends by x 1291, z -1342).
- Spaces were painted square to the lanes in every lot, though they slant in the photos of several. Decision 0210 slants them.
- An island can't cross a lane, so the school's pale walk stops at each lane and carries on beyond it.
- What's planted is a guess where the photos were taken with the leaves off: grass where it looks green, bark where it looks brown.
- The photos are a snapshot; a lot rebuilt since won't match.
