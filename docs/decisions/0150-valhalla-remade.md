# 0150: Valhalla Bar & Grill remade

## Context

Valhalla Bar & Grill is a bar and restaurant at 1000 NE Colorado Street, on the corner of C Street, a block east of The Coug. On the map its building was a plain box. Its OpenStreetMap outline is about 11 m along Colorado Street by 24 m along C Street, on ground that rises about 1.5 m from the front to the back. The C Street wall stands right at the street's edge.

A first version was guessed from the aerial view: one storey of brick with a false front and a long red awning. Since then, written street-level notes were taken by hand from Street View pictures of September 2025 (December 2026). They show a quite different building:

- two storeys: white board-and-batten siding upstairs, and a red-brown brick east end, two storeys tall, with a tall metal exhaust duct up its side;
- a flat roof with a thin dark edge;
- a deep fascia band along the ground floor, grey-tan with a dark red stripe at top and bottom and white panels;
- "Valhalla" in dark brown script on a cream panel, with "BAR & GRILL" in small capitals beneath, set into that band on the Colorado front and repeated round the corner;
- "COCKTAILS" in white on a dark panel low on the front at the left;
- glass roll-up garage-door windows with white grids on the ground floor, opening onto the patio;
- a balcony along the front upstairs with a black steel railing decorated with rings, and black-framed glass doors and windows;
- a small dark red canopy over the brick entrance at the east end;
- a street-level patio fenced with grey metal mesh panels and lined with metal bar stools.

## Decision

- **Rebuilt to the notes.** `docs/painting/valhalla.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - two storeys, the west part with a painted ground floor and white board-and-batten above, the east end in brick all the way up, under a flat roof with a thin dark edge and three roof units;
  - two glass garage doors with white grids on the Colorado front and three more round the corner on C Street, under the deep fascia band with its dark red stripes and white panels;
  - VALHALLA in dark brown on a cream panel with BAR & GRILL beneath, on the band's front and again on its C Street side near the corner, with little lamps over each;
  - the brick entrance with a glass door under a small dark red canopy and a lamp, and a black-framed window above;
  - the balcony along the front: three black-framed glass doors, a dark deck, and a black railing with rings between its rails;
  - the patio under the balcony along the front: concrete underfoot, grey mesh fence panels in black frames, the COCKTAILS panel on the fence at the left, a rail along the fence and seven metal bar stools;
  - the tall metal exhaust duct up the east side, bending into the roof;
  - black-framed windows upstairs along C Street and at the back, a side door, the kitchen windows and a back door.

  It's about 2,250 triangles.
- **The windows glow after dark**, with some left dark, chosen with a fixed seed. The lamps light up.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The script lettering of the real sign isn't copied; the wording and the colours match.

## Consequences

- The corner of Colorado and C now looks like the real Valhalla: a white two-storey bar with a brick end, a ring-railed balcony and a fenced patio.
- Some parts are still guesses, because the notes don't cover them: how many garage doors and windows there are on each side, the patio's size and the number of stools, the colour of the painted ground floor, the back and the side away from the street, and the little lamps over the signs. The patio is put under the balcony along the front, because the C Street wall stands right at the street. If better pictures turn up, the script can be changed and run again.
