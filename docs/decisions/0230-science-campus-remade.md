# 0230: the old steam plant and the science buildings matched to photos

## Context

The old steam plant on College Avenue showed thin bright lines where its halls meet: some walls were missing or one-sided, so grass showed through. Photos also show details the model had guessed wrong. Several science buildings nearby were still early models: plain brick boxes with the same windows on every side.

## Decision

Fix or remake them one at a time to their photos, as decisions 0220 and 0224 did. **Shape** comes from the OpenStreetMap outlines, the lidar ground and the aerial view. **Look** comes from photos, looked at and not copied. No WSU logos are used. The ground outside is in site files (decision 0206).

- **The College Avenue Steam Plant** (2,884 triangles, 101 KB; first remade in decision 0124): every hall now has all its walls, and its parapets have backs. Five photos of 2002 and 2013 on Wikimedia Commons corrected the rest: cream ribbed metal instead of stone, a second cream storey, a round rusty steel stack instead of a square brick one, a flat-topped tile silo standing on a brick room on red steel legs, a plain white chimney, and a grey metal shed at the north end. The coal yard outside is asphalt, not grass.
- **Abelson Hall** (5,820 triangles, 172 KB): the grey stone ground floor, banded brick, two storeys of tall cream sash windows between piers, the pale cornice, red metal plant rooms with louvres, the long glass roof, the fume pipes and the low block on the mall side. From three photos by WSU.
- **Eastlick Hall** (3,236 triangles, 101 KB): plain dark brick with tall towers at each end, the door deep under a concrete canopy, long low windows under concrete lintels, the low range and the walled terrace to the west. From the photo in WSU's 2020 teaching-labs proposal.
- **The Fulmer Hall complex** (5,680 triangles, 169 KB) as the three buildings it is: the 1935 hall with its stone band and roundels, the Annex's tan panels between dark brick fins, and the tall brick Synthesis block; with the plaza on the north side and the vent that stands on it. From WSU's photo of the north side and the aerial view.
- **One shared kit**, `docs/painting/science_kit.py`, on top of the engineering buildings'.
- Heald, Webster and Troy Halls were already remade from photos (decisions 0106, 0121 and 0092) and stay as they are.

## Consequences

- Guesses, where no photo was found: the steam plant's windows on the east side and its shed's doors.
- Also guesses: Abelson Hall's west windows and south doorway; Eastlick Hall's east, south and west windows, its south towers' heights and its low range's windows; Fulmer Synthesis's windows and doors, and the Annex's south doors. Heights are read from photos and the aerial view's lean, so they may be a metre or two out.
- Fulmer Hall's roundels are plain ovals: their carved chemistry pictures are too small to see on the map.
- The four models together are 78 KB bigger than the ones they replace, most of it Abelson Hall.
