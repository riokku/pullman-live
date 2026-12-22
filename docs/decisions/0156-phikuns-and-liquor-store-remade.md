# 0156: Phikun's Thai Cuisine and its neighbour remade

## Context

Phikun's Thai Cuisine is at 1020 South Grand Avenue, with parking round it. Just north of it is a long low block whose southern unit the map (OpenStreetMap) names the State Liquor Store. Their outlines are about 20 m by 10 m (Phikun's) and 19 m by 12.7 m (that unit). Both were first read from the aerial view alone.

Written notes taken by hand from Street View pictures of July 2025 now describe them:

- **Phikun's:**
  - cream or tan walls over a brown brick base;
  - a red standing-seam mansard that wraps the building, with a little hipped gable over the door;
  - glass double doors in brown frames and punched windows with blinds;
  - over the door, a sign with a navy Pepsi header strip and PHIKUN'S THAI CUISINE in red capitals on white;
  - the address 1020 in black running down the white door surround.
- **The unit north of it:**
  - no liquor store: it's signed DEPARTMENT OF LICENSING, in green capitals on a white panel;
  - Google lists no liquor store on South Grand, and Washington ended state-run liquor stores in 2012;
  - beige panels on the front, a white block end wall and a big stacked-stone feature panel;
  - a long low-sloped roof with a wide overhanging eave, shared with Largent's appliance store further north.

## Decision

- **Matched to the notes.** The two scripts keep the true shapes and build:
  - `docs/painting/phikuns.py`:
    - the cream-tan walls over a brown brick base, under a red standing-seam mansard with seams on all four sides;
    - a small hipped gable rising out of it over the glass double doors, with a white surround and 1020 down it;
    - the windows in brown frames with blinds half drawn;
    - the white sign hanging over the door, with PEPSI on a navy strip over PHIKUN'S and THAI CUISINE in red.

    The old name boards on the roof are gone. About 900 triangles.
  - `docs/painting/state_liquor_store.py`:
    - beige panel walls, the white block end wall on the south, and a dark stacked-stone feature panel at the south end of the front;
    - a long low roof sloping down to the front, with a wide eave over it;
    - the glass door and two windows;
    - DEPARTMENT OF LICENSING in green on a white panel under the eave.

    About 360 triangles.
- **The map's label stays.** The building keeps the name "State Liquor Store" in the landmark table, because that's how the map data names it and the model is matched to it by that name. Only the model shows what's really there.
- **No logos.** The sign letters are plain block capitals: red rather than a serif face on Phikun's, and green on the licensing office. The drink brand is written as plain letters on its navy strip.
- The two signs light up after dark.

## Consequences

- Phikun's now reads as the real one: a red tin mansard over cream walls and brick, with its little gable and white sign over the door.
- The unit next door shows the Department of Licensing office it really is, though the map label still says State Liquor Store.
- Still estimates: the heights, the mansard's depth, the gable's size, where the windows and the stone panel are, and how far the eave reaches.
