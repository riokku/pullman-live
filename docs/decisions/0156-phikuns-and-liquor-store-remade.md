# 0156: Phikun's Thai Cuisine and the State Liquor Store remade

## Context

Phikun's Thai Cuisine and the State Liquor Store stand side by side on the east side of South Grand Avenue, with parking round them. On the map both were generic shops with awnings and signs, built in code. Their OpenStreetMap outlines are about 20 m by 10 m (Phikun's) and 19 m by 12.7 m (the liquor store, the southern end of a longer block). The aerial view shows:

- over Phikun's, a pale pink flat roof with a few units, and a dark red band along its south and west edges, like a sloping mansard roof edge;
- over the liquor store, a white flat roof with a couple of units, joined to the rest of its block on the north.

No photo of either could be fetched from the sites this project can reach. Their look is read from the aerial view, the outlines and how small restaurants and shops like these are usually built.

## Decision

- **True shapes, built from two scripts.** `docs/painting/phikuns.py` and `docs/painting/state_liquor_store.py` build them in Blender, each in its own frame, turned to the map, as two landmarks.
- **Phikun's:**
  - grey-beige stone walls over a stone foot, up to a parapet round the pink flat roof with its units;
  - a sloping red-brown mansard along the south side and the west end, where the aerial view shows red, mitred at their corner, with a dark fascia;
  - windows along both, the glass front door on the south side with a step and two lamps, and a plain north side with a kitchen door;
  - PHIKUN'S over THAI CUISINE in gold letters on dark red boards standing on the mansard, one facing the lot and one Grand Avenue.

  It's about 790 triangles.
- **The liquor store:**
  - pale grey painted block walls over a dark foot, with a dark green band under the parapet round the white flat roof;
  - a glass shop front on the west side, facing the lot, with a step and two lamps, and LIQUOR STORE in white letters on a green board above;
  - a plain south side with a back door, and no north wall, where the rest of the block carries on.

  It's about 320 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Neither business's logo is copied, and the liquor store's sign just says what it sells.

## Consequences

- This stretch of Grand Avenue now reads as a Thai restaurant and a shop instead of two generic shops.
- Without photos, these are estimates: the colors, the heights, the doors and windows, and the signs. If photos turn up, the scripts can be changed and run again.
