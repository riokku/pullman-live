# 0093: Kimbrough Music Building remade from photos

## Context

The Kimbrough Music Building was painted in an early batch from a rough block model: a single brick block at one height, about 18 m. The 2024 lidar survey and WSU's photo of its south entrance show the real building differs. It is a modern brick music building made of several flat-roofed blocks, on ground that falls about 10 m from its south-west corner to its north-east corner:

- a low west wing of red-orange brick, whose roofs step up towards the north, with the building's name in dark letters on its south wall and a half-round bay at its south-west corner;
- a tall block on the east for the concert hall, about 14 m over the entrance and 24 m over the low ground on its north-east side, with a cream band along its top and a cream box on its roof;
- a big cream drum at the tall block's south-west corner, beside the front door;
- a flat grey canopy over the entrance, held from a mast by a cable, with a long low wall in front where students sit;
- a lower block on the north whose walls step back in a saw-tooth.

After Thompson Hall (decision 0090), it was the next central-campus landmark to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/kimbrough_music_building.py` builds the building in Blender from its OpenStreetMap outline. The building stands about 35 degrees off north, so the script builds it square and turns it at the end, as Thompson Hall's does. It cuts the outline into blocks, each with its own roof height from the survey, and draws a wall wherever a block meets the outside or rises above its neighbour. It builds:
  - the brick blocks with grey metal copings and flat roofs, and the tall block's cream top band, with a grey joint under it;
  - the cream drum, with a glass band under a grey ledge, panel joints, a grey top edge and a door at its foot, and the cream box on the roof, with its brick panel;
  - the entrance: glass doors in the recess and under the canopy, the canopy with its pale slatted edge, its mast and cables, and the low brick wall with a concrete top;
  - the name, KIMBROUGH MUSIC BUILDING, in small dark block letters on the west wing's south wall;
  - tall windows: one over the canopy, slots in the half-round bay under a grey ledge, a long window band in the low west annex, two floors of windows on the west and north faces, one or two in each saw-tooth step, and windows in the lower floors of the tall block's north-east face.

  It's about 1,800 triangles.
- **Heights come from the survey; the outline places it.** Each block's height is read from the lidar: the west wing at about 15 to 18 m over the lowest ground, stepping up to the north; the strip over the entrance at about 15.6 m; the saw-toothed north block at 15 m; and the tall block at 24 m, with the box on its roof at about 26.6 m.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet. The name is built from small blocks, not painted.

## Consequences

- The building now has its real blocks and heights, the drum and canopy at its front door, its name over the low wall, and roofs that step with the falling ground.
- Only one photo of the outside was found, of the south entrance. The other sides' windows are estimates: the west and north faces, the saw-tooth steps and the tall block's north-east face follow the survey's shape, but the number and size of their windows are guesses. The drum's exact size is estimated from the photo.
