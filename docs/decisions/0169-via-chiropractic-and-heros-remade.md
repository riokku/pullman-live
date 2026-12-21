# 0169: Via Family Chiropractic and Heros and Sports remade

## Context

Via Family Chiropractic (240 NE Kamiaken St) and Heros N Sports (245 NE Kamiaken St) are two small buildings on either side of Northeast Kamiaken Street, just north of downtown by the old steel railway truss bridge. On the map both were generic blocks built in code. Their OpenStreetMap outlines are both wedges:

- Via Family Chiropractic is about 26 m long, 9 m wide at its north-west end, which faces the street, and 4.4 m at its south-east end, with its parking lot along the south-west side.
- Heros N Sports is about 14 m long, 6.5 m wide at its south-east end, which faces Kamiaken Street, and 2 m at its north-west end.

A first version of the scripts was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of July 2025, in December 2026. They describe:

- **Heros N Sports:** red brick with metal coping on the parapet; a glass shop front with an OPEN neon and a wooden panelled door with "245" beside it; a rounded barrel awning striped maroon, green and cream; a long faded red board with rounded ends on the parapet, with "HEROS N SPORTS" in cream capitals and a navy star at its left end; a white A-frame by the kerb; red cable spools used as outdoor tables.
- **Via Family Chiropractic:** dark grey horizontal lap siding with bright red corner boards and red window surrounds; white-framed windows; a red fascia along the flat roof's edge; a door up a few steps with red handrails and "240" by it; no canopy; and a white panel on the wall facing the street with "VIA" in large dark letters, "family", "CHIROPRACTIC" in grey capitals, a small dark tree, a tagline, the phone number and the website.

## Decision

- **Rebuilt to the notes.** `docs/painting/heros_and_sports.py` and `docs/painting/via_family_chiropractic.py` still build round the outlines' corners as the map gives them, with a concrete foot that follows the ground.
- **Heros N Sports** now has the brick walls and metal coping, the glass shop front, wooden door, 245 and OPEN neon on the end facing Kamiaken Street, the striped barrel awning over them, the rounded red board with its star and name above, the white A-frame out front and two red spool tables beside the building. It's about 1,030 triangles.
- **Via Family Chiropractic** now has the dark grey siding with red corner boards, window surrounds and fascia, white window frames, its door up three steps with red handrails and 240, and the white panel with VIA, FAMILY, CHIROPRACTIC and the little tree on the street end. The tagline, phone number and website are drawn as thin grey lines, not spelled out. It's about 900 triangles.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). "family" is in script on the real panel and here in small capitals; neither business's logo is copied. The OPEN neon glows after dark, and so does a lamp over Via's door.

## Consequences

- Both buildings now look like the real ones from Kamiaken Street: the striped awning and red board at Heros, the dark siding, red trim and white panel at Via.
- Still guesses: where Heros's door sits beside its glass, the side and back walls of both, the spools' exact spot, and Via's window positions. The A-frame's writing is shown as lines. The truss bridge isn't part of these buildings.
