# 0166: Green Nugget remade

## Context

The Green Nugget is a shop on Southeast Bishop Boulevard, a short way north of Imported Car Service (decision 0165). Its OpenStreetMap outline is about 14.4 m by 12.3 m, square to the map, with Bishop Boulevard along its west side. The aerial view shows a dark roof and a pale walk along the south side.

The first model was read from the aerial view alone: dark boards with green trim, a flat roof and green signs. Written notes taken by hand from Street View pictures of September 2025 now describe it:

- dark charcoal grey siding with white window trim, under a low gable roof with grey shingles;
- a white board along the roof edge over the front, with "The" small and "Green Nugget" in dark serif script;
- a grey front door with a small window, two narrow white-framed windows on the left and one wider frosted window on the right;
- no awnings.

## Decision

- **Matched to the notes.** `docs/painting/green_nugget.py` keeps the true shape and builds:
  - charcoal siding with white corner boards, white trim round every window and door, and a concrete foot;
  - a low grey shingle gable roof, its ridge running east to west, with white fascia;
  - on the front, along the walk: the two narrow windows, the grey door with its small window and two lamps, and the wide frosted window;
  - the white board with THE GREEN NUGGET in dark letters along the roof edge over the front.

  It's about 530 triangles.
- **The front faces south**, onto the walk the aerial view shows. The notes don't say which side it's on.
- **Plain block letters** stand in for the serif script (decisions 0113, 0136). The board isn't lit.

## Consequences

- The shop now reads as the real one: dark with white trim and its white name board, instead of a green-signed box.
- Still estimates: which side the front is on, the heights, the side and back windows, and the lamps.
