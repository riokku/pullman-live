# 0145: The Papa Murphy's and Shin's Asian Market building remade

## Context

On South Grand Avenue, just north of the DQ, one small shop building holds Papa Murphy's at its north end and Shin's Asian Market at its south end. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is a box of about 27 m by 18 m, its long sides running a little west of north beside Grand Avenue. The aerial view shows:

- a white flat roof with five units down its middle;
- a dark teal strip along its edges, like a sloping metal mansard seen from above;
- the parking lot along its west side, and a wide pale walk along its south end.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view and from how small shop buildings like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/papa_murphys_shins.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - cream walls over a red-brown brick foot, up to a sloping dark teal metal mansard that runs all the way round, its foot standing 1 m out from the walls at about 3.4 m and its top at the roof's edge at about 4.9 m;
  - the white flat roof with five units down its middle, as in the aerial view;
  - two shop fronts on the parking lot, Papa Murphy's at the north end and Shin's at the south end, each with big windows round a pair of glass doors;
  - PAPA MURPHY'S on a red board and SHIN'S ASIAN MARKET on a green board, standing in front of the mansard over each shop front and again over the Grand Avenue side;
  - more windows and a second pair of doors for the market at the south end, onto the wide walk;
  - high windows and the market's delivery door on the Grand Avenue side, and Papa Murphy's back door and a window at the north end;
  - concrete walks along the shop fronts and the south end, with bollards by the doors.

  It's about 1,350 triangles.
- **The signs light up after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with a K and an apostrophe added. The brands' own logos aren't copied.
- **Red for Papa Murphy's and green for Shin's.** Red is Papa Murphy's usual colour; Shin's green is a guess.

## Consequences

- The building now reads as two neighbouring shops with their names on their fronts, instead of a grey box.
- Without a photo, these are estimates: the wall colours, the mansard, where the doors and windows are and the signs. If photos turn up, the script can be changed and run again.
