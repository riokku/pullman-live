# 0145: The Papa Murphy's and Shin's Asian Market building remade

## Context

On South Grand Avenue, just north of the DQ, one single-storey shop building at 1475 South Grand Avenue holds Papa Murphy's at its north (corner) end and Shin's Asian Market at its south end, with a smaller unit between them. Its OpenStreetMap outline is a box of about 27 m by 18 m, its long sides running a little west of north beside Grand Avenue. The aerial view shows a white flat roof with five units down its middle, the parking lot along its west side and a wide pale walk along its south end.

The first model was read from the aerial view alone, with cream walls over brick under a teal mansard. Written notes taken by hand from Street View pictures (the parking lot side in September 2022, the Grand Avenue side in September 2025) now describe it:

- white or beige stucco walls, a flat roof behind a parapet, and a charcoal split-face block wall beside Papa Murphy's; on the Grand Avenue side a green metal cap band runs along the top;
- Papa Murphy's sign: a red rectangle with a thin white border, the name in white capitals with TAKE 'N' BAKE PIZZA small underneath, shown on the parking lot and the Grand Avenue sides;
- Shin's sign: a navy panel with a light border, Shin's in white above ASIAN MARKET in tall, narrow white capitals;
- a dark grey standing-seam shed awning at Papa Murphy's, and green standing-seam shed awnings along the Grand Avenue side;
- Papa Murphy's glass shop front; Shin's windows covered with white panels, with an OPEN sign in one, and a notice on its street door saying the door is blocked;
- a round martial-arts school decal on the middle unit's window.

## Decision

- **Matched to the notes.** `docs/painting/papa_murphys_shins.py` keeps the true shape and builds:
  - white stucco walls up to a plain parapet round the flat roof (the teal mansard and the brick foot are gone), with a green metal cap band along the top of the Grand Avenue side;
  - on the parking lot side, from the north: the charcoal block wall at the corner, Papa Murphy's glass shop front under the dark grey standing-seam awning, the middle unit's glass front with its round decal (a white disc in a dark red ring), and Shin's front with its windows covered by white panels and a lit red OPEN sign;
  - the north end in the same charcoal block, with Papa Murphy's back door;
  - Shin's covered windows and second doors at the south end;
  - on Grand Avenue, green standing-seam awnings over Shin's street door (with its white notice) and windows and over Papa Murphy's windows;
  - the red Papa Murphy's sign with its white border and the navy Shin's sign with its light border on both long sides.

  It's about 2,000 triangles.
- **Plain block letters** for the signs (decisions 0113, 0136). Shin's script name is written in the same block capitals, and ASIAN MARKET is stretched tall and narrow. The decal's lettering is left off, too small to read. The signs and the OPEN sign light up after dark.

## Consequences

- The building now reads as the real one: a white strip with the red Papa Murphy's sign at the corner end, the navy Shin's sign, the grey awning on the lot side and the green awnings on Grand Avenue.
- Still estimates: the heights, how far the charcoal block runs (taken here as the north end and the corner beside Papa Murphy's shop front), the middle unit's width, and where the doors are.
