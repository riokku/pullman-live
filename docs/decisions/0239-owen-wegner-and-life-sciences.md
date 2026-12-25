# 0239: Owen Library, Wegner Hall and the life science buildings matched to photos

## Context

Decision 0238 left four science buildings as early models that didn't match their photos: brick boxes with the same large windows on every side, and Owen Library's bridge standing on the road it should cross.

## Decision

Remake all four as decision 0238 did. **Shape** comes from the OpenStreetMap outlines, the lidar ground and the aerial view. **Look** comes from photos, looked at and not copied: the College of Veterinary Medicine's (2023-24) and other WSU web pages', and WSU Libraries' archive. No WSU logos are used. The ground outside each is in its own site file (decision 0206).

- **Wegner Hall** (4,744 triangles, 154 KB): the 1940s front with seven bays of bronze windows between brick piers, two round-topped towers with arched stone doorways, and a planted terrace behind a brick wall; the plainer later half and its white plant room behind. Outside: the front walks and the walled south court.
- **Animal Disease Biotechnology Facility** (4,864 triangles, 142 KB): dark red-brown brick with rows of deep windows, the corner that curves inward, the bowed north side with its tall glazed bay, and the top floor that juts out on the south-east. Outside: curved concrete walls, two rows of square planters, and the bench and boulder where the walks meet.
- **Biotechnology/Life Sciences** (3,994 triangles, 121 KB): orange brick with paired strips of window and sunshades, open balconies in a concrete frame, a ribbed plant screen, and the glass hall under a wide roof on tall round columns. Outside: the grey plaza with its stone seat walls, and beds along the wall.
- **Owen Library** (3,976 triangles, 120 KB): two blocks of small deep windows over an open ground floor, plain brick sides, the white plant room, and the concrete bridge, which College Mall now passes under. The north-east block's opening is a floor higher than the rest, as in the photos. Outside: the south plaza and the paving under the north side.

`science_kit.py` gains two shared parts: windows really cut into a wall (`punched`), and curved walls (`facets`).

## Consequences

- Owen Library's only close photos are from 1976. The aerial view confirms its shape and gives its colour, but small later changes won't show.
- Guesses, where no photo was found: Wegner Hall's west side towards the back and its yard doors; the Animal Disease building's south-west and west sides and its doors; Biotechnology's north side and the hall's east side; Owen Library's west side and ground-floor glass.
- The 1976 photos show Owen Library's bridge about 5 m tall and lower than ours. The ground under it is some 2 m higher in today's survey, so ours is 3.7 m tall, set to leave room to walk and drive under.
- Heights are read from photos, so they may be a metre or two out.
- The four models together are 107 KB larger than the ones they replace.
