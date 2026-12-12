# Hand-off: downtown storefronts (December 2026)

Notes for picking this work up in a new Claude Code session, on any PC. To start one, open the repo and say:
"Read docs/handoff/downtown-storefronts.md and carry on with the downtown work."

## Where things stand

Two PCs work on this. **Before starting a block, `git fetch` and check `main` and the open PRs**: the other PC may already have done it.

- **Merged:** blocks 1 (#205), 2 (#206), 3 (#212), 4 (#213) and 5 (#215, the first with real shop signs).
- **Merged:** block 6a (#227) and block 6b (#229).
- **On the map:** blocks 1 to 6a (list PR #230) and block 6b (#232). String lights hang on the models in December (#231).
- **Chris's choice:** hand-model *every* downtown building individually. He turned down one kit for all of them, and he turned down doing only the named ones.
- **Signs for blocks 1–4 (11 December):** done in four sign PRs: #234 (Neill's, Chérie Amour, DREGS), #235 (Rico's, Hi-Tek, Shiki, RTOP), #236 (Grand's west side: Mini Hot Pot, Poppy Salon, O-Ramen, the Cordova) and #237 (south side of Main: B&L Bicycles, J&H Printing, Saunders, Northwest Engraving, Brused Books, Black Cypress). Signs that couldn't be read in the photos were left off, and changing marquee messages are left blank.
- **Some model names are one building off.** The sign PRs put each sign where the photos show it: Hi-Tek's sign is on `grand_buff_brick_shop`, Shiki's on `hitek_nails`, and `main_grey_shop` is really Northwest Engraving Service.
- **Still to do:** nothing for downtown. The work has moved on to other landmark families: see [landmark-families.md](landmark-families.md).
- The stems and map positions of blocks 3–5 are in their PRs. Each `.blend` also holds its script, whose header line gives the map position (`map x, z = ...`).

## How the downtown PRs work (Chris's rules)

- Each block PR carries only `assets/landmarks/<stem>.blend`, `public/models/landmarks/<stem>.glb` and `docs/screenshots/<folder>/`. **No** rows in `src/landmarks.ts` or `assets/LICENSES.csv`; those all go in the final list PR, so the block PRs never conflict with each other.
- Every PR is based on `main`, never on another open branch. Chris merges as-is and doesn't check the base.
- Never merge anything; Chris merges.
- **Signs (changed 11 December):** from block 5 on, buildings carry their real shop signs. Words, colours and simple logos are copied by hand from Google's street-level photos and built from shapes and Blender's own lettering. Nothing from Google goes into the app. Where a sign can't be read in the photos, leave it off rather than guess.
- Detail scales with size.
- Each PR body has before/after pictures and ends with **How to test**.
- Blender scripts in `tools/blender/` are never committed (that folder isn't in git). See "Getting the Blender scripts back" below.

## The list PR (done, kept as the recipe for adding rows)

For each building, add one row to `LANDMARKS` in `src/landmarks.ts`:

```ts
{ note: 'Neill\'s Coffee & Ice Cream', model: 'models/landmarks/neills_coffee.glb', x: -287.63, z: 119.38, rotationDegrees: 0 },
```

- Unnamed buildings use `note` instead of `name`. The landmark then finds its building by standing within 1 m of the outline's centre.
- Named ones (Hinrichs Trading Company, Market on Main, Porchlight Pizza, Subway, Beasley Realty, Esser Sandberg & Boyd, Market Square, Via Family Chiropractic) use `name`.
- Add the matching two rows per model to `assets/LICENSES.csv`, copying the pattern of earlier landmark rows.

Buildings modelled so far (stem, map x, z):

| Stem | x | z | Note |
| --- | --- | --- | --- |
| main_grand_corner_shop | -313.27 | 126.32 | Corner shop at Main and Grand |
| creative_image_studio | -305.25 | 126.75 | Creative Image Portrait Design |
| main_red_brick_block | -297.84 | 119.08 | Red-brick block on Main |
| neills_coffee | -287.63 | 119.38 | Neill's Coffee & Ice Cream |
| neills_flowers | -273.25 | 120.13 | Neill's Flowers and Pullman Vision Source |
| main_north_shop | -257.66 | 117.88 | Shop on Main by Kamiaken |
| dregs_block | -249.96 | 106.7 | DREGS, Pups & Cups and Helen's Rental |
| shiki_corner | -335.21 | 119.21 | Shiki Sushi |
| hitek_nails | -328.4 | 110.1 | Hi-Tek Nails & Tanning |
| grand_buff_brick_shop | -325.03 | 105 | Buff-brick shop on Grand |
| ricos | -319.54 | 116.92 | Rico's |
| regional_theatre_palouse | -317.22 | 99.7 | Regional Theatre of the Palouse |
| grand_false_front_shop | -311.57 | 89.57 | False-front shop on Grand |
| grand_brick_offices | -299.06 | 88.81 | Brick offices on Grand |
| market_on_main | -202.07 | 129.23 | Named "Market on Main": tan block on the corner of Main and Kamiaken (use `name`) |
| main_tan_medallion | -191.3 | 124 | Taller tan block with the medallion |
| plasma_center | -178.8 | 118.53 | Plasma Center |
| bridgeway_centre_west | -161.92 | 116.56 | Bridgeway Centre, west part (Identity Salon) |
| bridgeway_centre_corner | -152.22 | 130.9 | Bridgeway Centre corner tower (Mela) |
| audian_theater | -168.42 | 186.67 | Audian Theater, Sugar Babe Bakery and Scusi |
| porch_light_pizza | -186.7 | 84.86 | Named "Porchlight Pizza" (use `name`) |
| kamiaken_paradise_shops | -247.49 | 200.31 | Glassphemy, on Kamiaken by Paradise (unnamed: use `note`) |
| hinrichs_trading | -247.05 | 215.38 | Named "Hinrichs Trading Company": the stone building (use `name`) |
| subway_main | -28.67 | 143.03 | Named "Subway": Subway and Smoke City (use `name`) |
| beasley_realty | 2.4 | 193.48 | Named "Beasley Realty": now Hotel McCoy's motel block (use `name`) |
| esser_sandberg_boyd | 11.37 | 138.45 | Named "Esser, Sandberg & Boyd": dark low office (use `name`) |

## Blocks still to do (map x, z, tenants from map data)

Blocks 1–5 and 6a are done (see above).

All downtown blocks are modelled, on the map and signed. Next work is in [landmark-families.md](landmark-families.md).

Already modelled earlier and not to be redone: Town Centre, U.S. Bank, Muse on Main, BellTower, Brelsford Visitor Center, Old City Hall, Paradise Creek, Neill Public Library and the police station.

## How each building is made

1. **Outline and ground:** `node tools/landmark-footprint.mjs --at x,z --json` gives the outline in Blender coordinates (X east, Y north, metres from the centre). `--grid 4` gives the ground grid as `{"step","x0","y0","rows"}`.
2. **Per-building script** `tools/blender/<stem>_part.py`. It starts with `OUTLINE = ...`, `GROUND = ...` and `NAME = '<stem>'`, then builds the model with `Builder` `b` (body) and `w` (windows), and ends:
   ```python
   body = b.build(NAME, coll, M)
   windows = w.build(NAME + '_windows', coll, M)
   add_guides(OUTLINE, NAME, GROUND)
   ```
   Find which wall faces the street by number. Walls are edges of `ccw(OUTLINE)`, edge i runs from point i to i+1, and "out" is to the right.
3. **Build:** in Blender, run the text of `landmark_helpers.py + common_part.py + storefront_kit.py + sign_kit.py + <stem>_part.py` joined together. Store it in the .blend as a Text named `<stem>.py`, and **remove other buildings' texts first**.
4. **Export:** select the building's collection and export a GLB (Y up, no normals or UVs, apply modifiers) to `public/models/landmarks/<stem>.raw.glb`. Save a copy of the scene to `assets/landmarks/<stem>.blend`. Then run `npx -y @gltf-transform/cli meshopt <stem>.raw.glb <stem>.glb` and delete the raw file.
5. **Check on the map:** add the rows to `src/landmarks.ts` locally (don't commit them), then run the dev server (`pullman-live` in `.claude/launch.json`, port 5173; the first load takes 3–4 minutes).
   - Wait for `window.pullman`. Set the time to midday with `pullman.timeControl.slider` (value 750, then dispatch `input`).
   - Move the camera with `pullman.camera` / `pullman.controls` and `pullman.terrain.heightAt(x, z)`.
   - Take before/after screenshots, then `git checkout src/landmarks.ts`.

### The storefront kit (`storefront_kit.py`)

The kit's functions, all working on wall `i` of the ring:
- `wall`
- `quad`
- `stick` (a box hugging the wall)
- `shopfront` (windows between piers, doors)
- `awning` (fabric, or `flat=True` metal canopy)
- `cornice`
- `band` (sign board without words, painted strip)
- `upper_windows`
- `parapet`
- `rooftop_box`
- `mullions`
- `back_wall` (alley door, step, hood, vent)
- `corbels`
- `pilasters`
- `zigzag`
- `downspout`

### Getting the Blender scripts back on a new PC

`tools/blender/` is not in git. Every storefront `.blend` in `assets/landmarks/` (from #205 and #206) holds its complete build script in Blender's Text Editor: helpers, kit and the building's part, joined together.

To get the kit back, open one of those `.blend` files (for example `ricos.blend`). Copy the text between the line `# --- downtown storefront kit` and the building's `# --- <title> ---` header into a new `tools/blender/storefront_kit.py`.

`landmark_helpers.py` and `common_part.py` can be recovered the same way: they are the first two parts of that text. The sign kit (`sign_kit.py`: `lettering`, `wall_text`, `board`, `disc`, `ring_band`, `arc_text`, `blade`, `barrel`) is in every block 5 and 6a `.blend`, from `# --- shop sign kit` to the building header. Blender can run headless to pull the texts out: `blender -b file.blend --factory-startup -P script.py`, with a script that writes each `bpy.data.texts` item into `tools/blender/`.

## Small known things

- The `.blend` files in #205 also carry the other six block-1 scripts as extra texts. This is harmless; just clean them up if one of those buildings is ever rebuilt.
- Street View URLs typed in directly come up black, or snap to visitors' photos. What works: open a shop's place page (for example `google.com/maps/search/Mela+Pullman`), click the Street View thumbnail at the bottom right, then drag to turn and click the road to step along. Satellite view at about 80 m sorts out which outline is which shop.
- The `edges.js` helper and `landmark-footprint.mjs --at` both find a named building's outline only by its name: `--at` picks the nearest *unnamed* one. Use the name for Market on Main, Porchlight Pizza and other named buildings.
- When testing on the map, rows for unnamed buildings need `note`, not `name`, or they quietly don't show.
