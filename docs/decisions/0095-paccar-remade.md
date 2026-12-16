# 0095: The PACCAR Environmental Technology Building remade from photos

## Context

The PACCAR Environmental Technology Building was painted in an early batch from a rough block model. WSU's photos, the architects' drawing and the 2024 lidar survey show the real building, which opened in 2015 on the south side of East Grimes Way, where Northeast Lincoln Drive meets it. It is a five-storey laboratory block of dark red brick, with its windows in tall strips and white panels between the floors, a big window wall facing the street and a white penthouse on the roof. At its north-west corner, a glass box stands over the front door on wooden posts, with a lit wooden ceiling. Behind that is a tall wing clad in white metal, with a two-storey glass room hung out over its corner. Below are a lower white box with tall narrow windows and a long low wing running south into a grassy bank. After Schweitzer Engineering Hall (decision 0094), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/paccar.py` builds the building in Blender. It stands about 3.35 degrees off north, so the script builds it square and turns it at the end, as Schweitzer's does. It builds:
  - the laboratory block's brick walls: strip windows on three sides, the six-bay window wall and the top floor's square windows facing Grimes Way, the side door, the white penthouse and two exhaust stacks;
  - the glass box over the front door: its glass ground floor set back under a wooden ceiling with small lamps, the wooden posts, the canopy over the steps, and dark fins on its west end;
  - the tall white wing with a few windows, and the glass room hung out over its north-west corner, with tall white fins on its west face;
  - the white box with five tall narrow windows on its west side and a big window to the north;
  - the long low wing: glass and fins over a concrete base at its foot, then bands of windows above the bank.

  It's about 2,500 triangles.
- **The walls follow the survey, not the outline.** The lidar shows each block's height (21.8 to 23.2 m for the laboratory block, about 22 m for the white wing, 15 m for the glass box, 11 m for the white box and the low wing). It also puts the laboratory block's south wall about 4 m south of where the OpenStreetMap outline has it, and the white box further west. The model follows the survey, as Kimbrough's does (decision 0093).
- **One false tree removed.** The lidar tree finder only skips roofs inside OpenStreetMap's outlines. So it took the block's south-east corner, outside the outline, for a 21 m tree. That one entry is removed from `public/data/trees.json`. Running `tools/fetch-trees.mjs` again would bring it back until the outline is fixed.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time. The ceiling's lamps glow at night.
- **No picture of its own.** Everything uses the shared painted sheet.

## Consequences

- The building now has its real shape and heights: the brick laboratory block, the glass entrance, the white wing and its hung glass room, and the low wing on the bank.
- The photos show the north and west sides. The strip windows on the south and east sides, the low wing's windows and the penthouse's outline (from the survey) are estimates.
