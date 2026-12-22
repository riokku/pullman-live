# 0157: Bristol Bay Flooring remade

## Context

Bristol Bay Flooring is a flooring shop at 810 South Grand Avenue, with its long west side facing the street and its lot, and the hillside rising behind it. Its OpenStreetMap outline is about 30 m by 12 m, turned about 9 degrees to the map. The first model was read from the aerial view alone: a white gable roof, pale blue-grey walls, a glass showroom front and a navy name board.

Written notes taken by hand from Street View pictures of September 2025 now describe it:

- a steel building with light grey corrugated metal walls and a red brick base along the street side;
- a deep blue standing-seam mansard band all the way round, with a flat roof behind (the aerial view's white roof);
- a white roll-up door and a grey side door on the south end, and one white-framed window on the front;
- a white sign on a post above the roof line at the front: a grey line drawing of a leaping salmon, BRISTOL BAY FLOORING in small dark capitals and a smaller line of text underneath;
- a red shipping container and stacked building materials at the side.

## Decision

- **Matched to the notes.** `docs/painting/bristol_bay_flooring.py` keeps the true shape and builds:
  - light grey corrugated walls, with a red brick base along the street side and a concrete foot elsewhere;
  - the deep blue mansard band with its seams on all four sides, round a white flat roof with a couple of units;
  - the single white-framed window on the front;
  - the white roll-up door and the grey side door on the south end, with a lamp;
  - the white sign on its post rising above the mansard over the front, with a few grey strokes for the fish, BRISTOL BAY FLOORING in dark letters and a row of short grey dashes for the line too small to read;
  - the red shipping container with its ribs by the south end, and three pallets of stacked materials.

  The glass showroom front and the navy board are gone. It's about 780 triangles.
- **No logos.** The fish is a plain drawing in a few strokes, and the words are block capitals rather than the sign's serif letters.
- The sign lights up after dark.

## Consequences

- From the street the shop now reads as the real one: a grey steel building with a blue mansard band and a brick base, the white fish sign above the roof, and the red container by its south end.
- Still estimates: the heights, the mansard's depth, where the window, the sign and the container are, the small line on the sign, and what the stacked materials are.
