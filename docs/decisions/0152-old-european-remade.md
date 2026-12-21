# 0152: Old European's building remade

## Context

The Old European Restaurant, a breakfast restaurant, is at 455 South Grand Avenue, in a single-storey building. Its OpenStreetMap outline is about 17.5 m by 18.5 m, turned about 32 degrees to the map, with one side facing Grand Avenue and one facing its parking lot. The aerial view shows a white flat roof with a few units and a red band along the two sides facing Grand Avenue and the parking lot.

The first model was read from the aerial view alone, with cream walls, a red mansard and dark green name boards. Written notes taken by hand from Street View pictures of July 2025 now describe it:

- blue-green (teal) lap siding with red corner trim;
- a red standing-seam metal roof, with a row of gables facing the street, each a cream gable end crossed by red half-timber boards in a criss-cross pattern;
- a row of white bay windows with divided panes, red frames and small red flower boxes, each under its own little shingled hood;
- a white picket fence and potted plants along the side, so the whole thing reads like a Central European cottage;
- a pole sign: a cream panel in a red frame with "The" small in pink, "Old European" large in red old German letters, "Restaurant" small and "BREAKFAST & LUNCH", with blue, pink and grey folk-painted flourishes in its corners, over a white reader board in black capitals ("FREE KID HOTCAKES / MONDAY THRU SUNDAY" when photographed).

## Decision

- **Matched to the notes.** `docs/painting/old_european.py` keeps the true shape and builds:
  - teal lap siding over a concrete foot, with red corner boards;
  - the red sloping roof along the Grand Avenue and parking sides as red standing-seam metal with darker seams and a red fascia, round the white flat roof inside its parapet;
  - three cream gables on the Grand Avenue side, each with red half-timbers (a tie, a king post and criss-cross braces) under its own little red metal roof;
  - white bay windows with divided panes along both front sides, each in a red frame with a red flower box of flowers beneath and a little shingled hood above;
  - the glass front door on the parking side in a red frame, with a step, two lamps and a potted plant either side;
  - a white picket fence along the Grand Avenue side, with potted plants;
  - the pole sign at the street edge of the lot, its two faces turned to the traffic on Grand Avenue: the cream panel in its red frame with THE in pink, OLD EUROPEAN, RESTAURANT and BREAKFAST & LUNCH in red, and small pink and blue flourishes in the corners, over the white reader board reading FREE KID HOTCAKES / MONDAY THRU SUNDAY.

  The name boards on the roof are gone, since the notes show none. It's about 3,300 triangles, many of them in the picket fence.
- **Plain block letters** for the signs (decisions 0113, 0136); OLD EUROPEAN is in block capitals rather than the real old German letters, and the flourishes are small plain shapes. The pole sign's panel and reader board light up after dark.

## Consequences

- The restaurant now reads as the real one: a teal cottage with a red roof, half-timbered gables and flower boxes, and its pole sign by the street.
- Still estimates: the heights, the gables' number and size, which sides the bay windows are on and how many, where the fence and pots stand, and where the pole sign stands on the lot's street edge. The reader board's wording changes in real life.
