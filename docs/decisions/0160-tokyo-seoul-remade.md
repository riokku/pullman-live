# 0160: Tokyo Seoul's building remade

## Context

Tokyo Seoul is a sushi and Korean barbecue restaurant at 905 East Main Street, in the Pullman Garden Inn building on the north side of the street, with Southeast Latah Street behind it. On the map the building was a plain box. Its OpenStreetMap outline is about 35 m by 14 m, turned about 13 degrees to the map, with its north end towards East Main Street. The ground falls about 3 m from the small lot on its east side to the big lot on its west. The aerial view shows a lower part under a white flat roof at the south end.

An earlier version of this model had to guess its look from the aerial view. Since then, written street-level notes were taken by hand from Street View pictures of May 2026, in December 2026. They say:

- the building is two storeys of white horizontal lap siding, with dark brown posts and trim on the right-hand part, under a low-pitched gable roof of dark brown shingles with several round metal vents;
- a small gabled porch with a dark shingled roof and white trim stands over a single glass door, with 905 beside it; handrails lead up two short sets of steps;
- left of the entry, a black-framed board holds five orange square tiles with one black letter each, spelling TOKYO, with SEOUL in small, widely spaced white letters on orange underneath;
- further left, a pale panel for another tenant shows a black top hat and dark lettering starting MR. K;
- the upper floor has punched windows; the ground floor has a wide window at the right, with a blue and red OPEN sign;
- a pole sign by the road, shared with the hotel, has a dark grey-blue top panel with pullman in thin white lower-case letters and GARDEN INN under it, and a navy lower panel with the orange TOKYO tiles, SUSHI & KOREAN BBQ in white, and two red squares each holding one gold character.

## Decision

- **Matched to the notes, built from a script.** `docs/painting/tokyo_seoul.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - two storeys of white lap siding over a stone foot that grows tall on the low west side, with punched windows on the upper floor all round;
  - the low-pitched gable roof in dark brown shingles, gable ends to the north and south, with brown fascia and rake boards and four round metal vents;
  - the right-hand part of the front with its dark brown posts and a brown band between the floors, and the wide window with the OPEN sign, red letters in a blue frame;
  - the small gabled porch over the glass door, with white trim and posts, 905 beside the door, two lamps, and two short flights of steps with black handrails;
  - the TOKYO sign left of the entry and the MR. K panel with its top hat further left;
  - the lower kitchen at the south end under its white flat roof, kept from the aerial view;
  - the shared pole sign by East Main Street, on two posts, with both panels on both faces.

  It's about 2,500 triangles, most of them in the lettering.
- **Lit after dark.** The orange tiles, the white letters, the OPEN sign and the porch lamps use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The brush-stroke letters on the tiles are plain black capitals, and the two gold characters on the pole sign are plain gold squares, because the notes don't say which characters they are.

## Consequences

- The building now reads as the real one: a white two-storey building under a brown gable roof, with the orange TOKYO tiles by its little porch and the shared pole sign by the street.
- Some things are still guesses: the heights, which side the entry is on (the model keeps it on the east side, facing the small lot), the end walls and the west side, the kitchen at the south end, the MR. K lettering past the first letters, and where exactly the pole sign stands. If new pictures turn up, the script can be changed and run again.
