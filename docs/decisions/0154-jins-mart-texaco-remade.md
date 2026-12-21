# 0154: The Texaco station and Jin's Mart remade

## Context

The Texaco station on South Grand Avenue has a pump canopy near the road and a long shop behind it, Jin's Mart. On the map the shop was a generic grey shop with an awning and a sign, built in code, and the canopy, which the map names Texaco, was a flat top on a single post. Their OpenStreetMap outlines are about 10 m by 6.4 m (the canopy) and 19 m by 6.7 m (the shop), both turned about 60 degrees to the map, with the shop's long front facing the canopy and the road. The aerial view shows:

- the canopy's white top, with a grid of panels;
- the shop's pale pinkish flat roof with a couple of units, set against a slope that rises behind it.

No photo of either could be fetched from the sites this project can reach. Their look is read from the aerial view, the outlines and how small fuel stations are usually built.

## Decision

- **True shapes, built from two scripts.** `docs/painting/jins_mart.py` and `docs/painting/texaco.py` build them in Blender, each in its own frame, turned to the map, as two landmarks.
- **The canopy** is open underneath: a flat roof on four square columns, white on top, with a red fascia band and a thin dark stripe, TEXACO in white letters on its two long faces, square lights underneath, and two concrete pump islands, each with two pumps. It's about 310 triangles.
- **Jin's Mart:**
  - grey-beige stone walls over a dark foot, with a red band under the parapet, round a flat roof with two units;
  - the glass shop front facing the pumps, with the door in the middle, a step and two lamps, and JIN'S MART in white letters on a red board above;
  - plain walls set into the slope behind, a back door at the north end and a small window at the south end.

  It's about 360 triangles.
- **The signs and the canopy lights light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The fuel brand's logo isn't copied; its red is used for the canopy.

## Consequences

- The station now reads as a fuel stop, with an open canopy over the pumps and the shop behind, instead of a generic shop and a canopy on one post.
- Without photos, these are estimates: the colors, the heights, the pumps and islands, the doors and windows, and the signs. If photos turn up, the scripts can be changed and run again.
