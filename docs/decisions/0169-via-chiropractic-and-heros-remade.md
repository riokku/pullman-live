# 0169: Via Family Chiropractic and Heros and Sports remade

## Context

Via Family Chiropractic and Heros and Sports are two small buildings on either side of Northeast Kamiaken Street by the Downtown Riverwalk. On the map both were generic blocks built in code: a red brick box and a grey shop with a sign. Their OpenStreetMap outlines are both wedges, narrow at their north-west ends:

- Via Family Chiropractic is about 26 m long, 9 m wide at its north-west end and 4.4 m at its south-east end, with its parking lot along the south-west side.
- Heros and Sports is about 14 m long, 6.5 m wide at its south-east end, which faces Kamiaken Street, and 2 m at its north-west end.

The aerial view shows white flat roofs on both, a dark band along the north-west end of Via Family Chiropractic and a dark band along the north-east side of Heros and Sports. The lidar ground rises about 3 m across each of them, towards the east.

No photo of either building could be fetched from the sites this project can reach. Their looks are read from the aerial view, the outlines and how small buildings like them are usually built.

## Decision

- **True shape, built from scripts.** `docs/painting/via_family_chiropractic.py` and `docs/painting/heros_and_sports.py` build the buildings in Blender round their outlines' corners as the map gives them, so the wedges keep their shape. They share a stone foot that follows the ground along every wall, and a parapet that follows the outline.
- **Via Family Chiropractic** has pale grey walls with white trim, the white flat roof with a dark teal band along the north-west end, a glass door under a teal canopy on two posts on the parking side, windows along both long sides and the wide end, a walk along the front, and VIA FAMILY CHIROPRACTIC in white letters on a teal board over the canopy. It's about 790 triangles.
- **Heros and Sports** has dark red board walls with white trim, the white flat roof, a navy awning along the north-east side over the glass door and windows, where the aerial view shows the dark band, a walk along that side, and HEROS AND SPORTS in white letters on navy boards on the end facing Kamiaken Street and over the awning. It's about 740 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Neither business's logo is copied.

## Consequences

- The two wedge-shaped buildings by the Riverwalk now read as a clinic and a sports shop with their names showing, instead of generic blocks.
- Without photos, these are estimates: the colors, the heights, the doors and windows, the canopy, the awning and the signs. If photos turn up, the scripts can be changed and run again.
