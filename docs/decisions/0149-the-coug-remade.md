# 0149: The Coug and Insomnia Cookies remade

## Context

The Coug is the bar at 900 NE Colorado Street, at B Street, near campus. Insomnia Cookies is the late-night cookie shop next door at 902, in a separate building. On the map both were plain boxes. Their OpenStreetMap outlines are about 15.5 m by 10 m (The Coug) and 8 m by 10 m (Insomnia Cookies), side by side along Colorado Street, on ground that rises about 3 m from the street to the back.

No photo could be fetched from the sites this project can reach. A first version was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of July 2025 (December 2026). They describe:

- **The Coug:** a Tudor-style cottage, with red-brown brick on the ground floor and cream stucco gables with dark brown half-timbering, upright posts and curved braces. It has a steep grey shingle roof with two large gables facing the street, a small gabled dormer between them and a brick chimney at the back. The door is in the middle under the left gable, with a small round-arched window either side and 900 on the beam over it. Larger dark-framed windows hold neon beer signs and a round orange sticker, and there are small multi-pane windows in each gable. There is no sign board: "the Coug" is lettered in white on the glass door. A raised brick patio runs along the street, with brick piers, black iron railings and high-top tables, and brick steps with a concrete-capped wall at its west end.
- **Insomnia Cookies:** two storeys of red-brown brick, the ground floor's base in a stone veneer of many-colored slate tiles, under a grey shingle gable roof with a white soffit and trim. "insomnia cookies" is in purple-violet letters fixed to the brick over the shop front, with the round logo on the left. The glass shop front has a central door, a black-and-white wavy-stripe graphic along the foot of the windows, WARM COOKIES in white on the right-hand window, a small teal "u up?" neon in the left-hand one and 902 at the left. There is no awning. Upstairs are flats with large white-framed windows.

## Decision

- **True shapes, built from two scripts, matched to the notes.** `docs/painting/the_coug.py` and `docs/painting/insomnia_cookies.py` build the two buildings in Blender, each in its own frame, turned to the map.
  - The Coug has everything in its notes. The half-timbering is drawn as dark strips on the stucco gables, on the street side and both ends, and the curved braces are short arcs. Its ridge runs along the street, and the two street gables and the dormer stand on the front slope. It's about 1,940 triangles.
  - Insomnia Cookies has everything in its notes except the round logo. Its gable faces the street, an estimate the notes don't settle, with a small attic window in the gable. The east end and the back have upstairs windows and a back door. It's about 860 triangles.
- **The lettering, the neon signs and the windows light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block capitals**, as on the other built signs (decisions 0113, 0136). No logos are copied.
- The first version's red awning, wooden deck and sign board on The Coug, and Insomnia's flat roof and blue awning, are gone: the notes show none of them.

## Consequences

- The corner now looks like the real one: the brick-and-timber cottage behind its brick patio, and the taller brick cookie shop next door with its purple name.
- Still estimates: the backs of both buildings, which way Insomnia's roof runs, and the sizes of the windows. If newer notes turn up, the scripts can be changed and run again.
