# Hand-off: landmark families after downtown (11 December 2026)

Notes for picking this work up in a new Claude Code session, on any PC. To start one, open the repo and say:
"Read docs/handoff/landmark-families.md and carry on with the shops."

Downtown is finished (see [downtown-storefronts.md](downtown-storefronts.md) for how those were built). Since then the work has moved on family by family: groups of named buildings around town, each replaced by a hand-made model.

## Storybook look approved (12 December 2026)

Pullman Live has moved to a hand-painted storybook look (decision 0010, [storybook style guide](../storybook-style.md)). **The test building, the Audian Theater (`audian_theater`), was approved in its second version, and Chris wants that style for everything.** Its pictures are in `docs/screenshots/painted-audian/`.

**Chris chose the WSU buildings first.** The first five brick halls (Bryan, Thompson, Stevens, College and Van Doren) are painted with the town's one shared painted sheet (decision 0011) by `docs/painting/brick_hall.py`. The second five, the old halls just west of them (Elmina White Honors, McCroskey, Community/Duncan Dunn, Wilmer-Davis and Morrill), were painted the same way.

**Overnight on 12 December, the rest of the WSU brick buildings were painted the same way**, in batches of five or six, one pull request each (batches 3 to 16, pull requests #250 to #263, about 70 buildings). Each batch has its pictures in `docs/screenshots/painted-wsu-<batch>/`. Every batch branch starts from `main` and carries the same script fixes, so they merge in any order; only the credits list (`assets/LICENSES.csv`) can conflict, where two batches change neighbouring lines.

**On 13 December, Chris asked for the shops next.** Shops batch A (Bishop Blvd) was painted the same way, with `SHOPFRONTS=1` so ivy keeps off the shop windows: O'Reilly, Palouse Pediatric Dentistry, Planned Parenthood, RPM Express Wash, Chipotle, Safeway Fuel, Starbucks (Brelsford), Family Eye Clinic, Washington Trust, Jiffy Lube, P1FCU and Gypsy Java. Its pictures are in `docs/screenshots/painted-bishop-shops/`. Batch B (north Grand and Stadium Way) is next, then the apartment complexes.

These WSU buildings were left as they are, and why:

| Building | Why it was left out |
| --- | --- |
| Compton Union Building | The script took bites out of its long strip windows. |
| Terrell Library | It is underground, under the lawn. |
| Stephenson East, North and South | Concrete towers, not brick. |
| Information Technology Building | Red brick patches showed through its grey panel front. |
| Allen Center | Mostly grey panels and glass; about 8,400 triangles. |
| Webster Hall | A concrete tower. |
| Indoor Practice Facility | Its white metal walls came out looking like wood. |
| The Spark, Student Recreation Center | Mostly glass and concrete. |

Ask Chris which family is next. Shop batch C, the apartment complexes and the houses wait until then. The tables below stay as the plan for the batches.

How a WSU brick hall is painted:

1. Take its flat-coloured `.blend` (from `main`, or from git history if it has already been painted) and run `brick_hall.py <flat .blend> <out.blend> <out.glb> <name>`. A big hall with a couple of hundred windows goes over the triangle budget: add `12 5` at the end for a coarser bending grid (Elmina White, Community/Duncan Dunn and Wilmer-Davis use it; the very biggest use `14 5` or `18 7`, such as the Veterinary Teaching Hospital). The walls' wobble grows with the grid, so a coarse grid still looks hand-made. Then `gltf-transform meshopt` the glTF into `public/models/landmarks/<name>.glb`, and copy the painted `.blend` to `assets/landmarks/`.
2. The script needs: windows in an object with "window" in its name, towers in an object with "tower" in its name, and material names that say what they are (brick, stone, roof, glass, door, iron; anything else is trim).
3. Look at it with `preview.py` (the tiles come from `painted_sheet.py <folder>`) from the front, the side and the corner, then on the map by day and at night.
4. Watch for: windows that already have trim keep their own frames; only spires (roofs that narrow to a point) get taller; a tower leans as one piece. Look at each hall from above too: a flat roof with courtyards cut out of it must still leave the courtyards open. Materials named `flat` or `light_flat` are a wing's flat roof and get the flat-roof tile.
5. Tan or buff brick (more yellow than red: green above 0.4 times red) keeps its own colour; red brick gets the shared brick red. Check pale-brick halls such as Cleveland, Clark and Food Quality after any change to the colours.
6. Check that no window glass ends up hidden behind a thickened wall or roof: compare a count of hidden windows before and after painting. A few at an inside corner are fine; say so in the pull request.
7. Before starting a building, check `git log main -- public/models/landmarks/<name>.glb`: if it was already painted, don't paint it again.

The theater has its own picture and about 10,200 triangles; that stays the one exception.

How the theater was made (headless Blender, `pip install bpy` works), for the batches after it. The script itself is [docs/painting/audian_theater.py](../painting/audian_theater.py):

1. Open the landmark's `.blend`, join its parts into one object, and delete faces nobody sees (the floor) and old trim bands the new cornice replaces.
2. Work in the building's own frame: take the direction of the front wall from the roof outline (buildings sit a few degrees off north), and use the outline's box centre, not the average of its corners.
3. Tag each face with a part: the body, which bends, and each attached piece (sign, crown, every roof prop), which only moves as a solid.
4. Add the storybook pieces: a stepped cornice and corbels, bigger tipsy sign letters resting on the sign, bulbs (`_lamp`) and real letter-board tiles on a marquee, and roof props sitting upright and sunk 0.4 m into the roof.
5. Cut the body into a grid and bend it: taper and lean a few percent, puff walls out up to 0.4 m between corners above the shopfronts only, sag the parapet top about 0.38 m between corners, and dome the roof. Bevel the sharp edges by about 0.1 m in two steps.
6. Give each material an emission-only painted shader: chunky bricks, brush strokes, warm tops and cool blue-violet bottoms, ambient occlusion, light-catching bevels and broad washes, plus weathering (rain streaks, damp and moss at the base, cracks on brick only, ragged-edged ivy on side and back walls). Glass stays teal (about 0.06, 0.16, 0.2), so the map makes it glow at night.
7. Unwrap everything except lamps and letter tiles, shrink the flat roof's island to about 0.55 and pack. Bake EMIT to a 1024 × 1024 image (48 samples, margin 10) and give the object one material using it. Keep `_lamp` and `_windowless` materials as they are.
8. Export the glTF with a JPEG texture (quality 88), then `gltf-transform meshopt` it.
9. Check it against the clean line work rules in the style guide (nothing overlapping, cutting in or floating), from the front, the side and the corner, by day and at night.

## Where things stand

Two PCs work on this. **Before starting, `git fetch` and check `main` and the open PRs**: the other PC may already have done the next batch.

| PR | What | Buildings |
| --- | --- | --- |
| #239 | Churches and civic | 17: The Church in Pullman, Resonate Church, Sacred Heart's house on Ash St, Parish Office, both Latter-day Saints chapels, Church of Christ, Pullman Islamic Center, President's House, Fire Station 2, Fire District 12, Whitcom 911, Chamber of Commerce, Humane Society (two buildings), Mary's Park shelter, KQQQ Radio |
| #240 | Shops, batch A: Bishop Blvd | 14: McDonald's (Grand/Bishop), O'Reilly, Palouse Pediatric Dentistry, Planned Parenthood, RPM Express Wash, Chipotle, Safeway Fuel, Starbucks (Brelsford), Family Eye Clinic, Washington Trust, Jiffy Lube, P1FCU, Columbia Bank (Fairmount), Gypsy Java |
| #241 | Shops, batch B: north Grand and Stadium Way | 12: Nye Street Professional Building, Palouse Treasures, Enterprise, Nuevo Vallarta, Pizza Hut, Apex Cannabis, Golden Teriyaki, Jack in the Box, McDonald's (Stadium Way), Taco Bell, Starbucks (Stadium Way), Pullman Family Medicine |

When this was written, all three were open and waiting for Chris to merge them. They merge cleanly in any order (checked with `git merge-tree`).

**The churches and civic buildings are painted** in the storybook style (13 December): the 17 from PR #239 plus the BellTower Event Venue, Community Congregational, Emmanuel Baptist, Living Faith Fellowship, Pullman Adventist, Presbyterian, St. James Episcopal, Trinity Lutheran and Sacred Heart Catholic churches, with `brick_hall.py`. Pictures are in `docs/screenshots/painted-churches-civic/`.

**Batch B is painted** in the storybook style (13 December): Nye Street Professional Building, Palouse Treasures, Enterprise, Nuevo Vallarta, Pizza Hut, Apex Cannabis, Jack in the Box, McDonald's (Stadium Way), Taco Bell, Starbucks (Stadium Way) and Pullman Family Medicine, with `brick_hall.py` and `SHOPFRONTS=1`. Golden Teriyaki was already painted with downtown. Pictures are in `docs/screenshots/painted-grand-shops/`.

**The Greek houses are painted** in the storybook style (13 December): all 36 fraternity and sorority houses on College Hill, with `brick_hall.py`. Pictures are in `docs/screenshots/painted-greek-houses/`.

## Next: shops batch C (21 buildings)

Chris chose shops and restaurants after churches and civic, split into three batches by area. Batch C is the rest, spread around town. The street point is the nearest road point, as `lat,lon`, for the Street View link. The heading is from that point to the building.

| Stem (suggested) | Map name | x | z | Street point | Heading |
| --- | --- | --- | --- | --- | --- |
| heritage_auto_repair | Heritage Auto Repair | -616.7 | 587.1 | 46.725868,-117.185492 | 122 |
| texaco | Texaco | -603.1 | 535.6 | 46.726253,-117.185136 | 122 |
| state_liquor_store | State Liquor Store | -552.7 | 1038.8 | 46.721520,-117.184767 | 77 |
| phikuns_thai | Phikun's Thai Cuisine | -550.6 | 1052.7 | 46.721396,-117.184726 | 77 |
| chase_bank | Chase | -297.8 | -16.4 | 46.731037,-117.180652 | 303 |
| columbia_bank_downtown | Columbia Bank (the one at -295, -79) | -295.2 | -79.3 | 46.731959,-117.181399 | 123 |
| heros_and_sports | Heros and Sports | -184.5 | 15.8 | 46.730769,-117.179220 | 303 |
| via_family_chiropractic | Via Family Chiropractic | -152 | 39.2 | 46.730754,-117.179235 | 123 |
| tokyo_seoul | Tokyo Seoul | 552.8 | 412.9 | 46.727182,-117.170014 | 65 |
| munir_daud | Munir Daud + Association | 612.4 | -2115 | 46.750031,-117.168805 | 311 |
| zoe_coffee | Zoe Coffee and Kitchen | 658.1 | 518.1 | 46.726530,-117.168062 | 225 |
| oneway | Oneway | 677.8 | -294 | 46.733507,-117.168126 | 2 |
| the_coug | The Coug | 712.1 | -288.6 | 46.733491,-117.167678 | 3 |
| insomnia_cookies | Insomnia Cookies | 724.6 | -289.5 | 46.733484,-117.167515 | 3 |
| sellas | Sella's | 761.8 | 615.8 | 46.725592,-117.166761 | 227 |
| sunset_mart | Sunset Mart | 936.2 | 1020.2 | 46.721826,-117.164425 | 255 |
| imported_car_service | Imported Car Service | 952 | 1291.8 | 46.719232,-117.164059 | 284 |
| green_nugget | Green Nugget | 1015.5 | 1264.4 | 46.719566,-117.163992 | 91 |
| piece_of_mind | Piece of Mind | 1037 | 1287 | 46.719425,-117.164003 | 99 |
| cougs_corner_mart | Cougs Corner Mart | 1661.5 | -1389 | 46.743736,-117.155411 | 143 |
| tin_tan_tacos | Tin Tan Tacos | 1708.1 | -1421.5 | 46.744045,-117.154817 | 143 |

Map x, z are the outline's rough centre. The exact centre for the `LANDMARKS` row comes from the footprint tool's `centre`.

### Left out, on purpose

- **For the apartment family:** Emerald Downs (Maintenance, Office, Mailboxes), Pimlico (Maintenance Building, Office & Mailboxes), Pine Ridge AA–EE, "Leasing Office", "Office" and Pullman Guest Suite.
- **Not sorted yet, ask Chris:** Farm House, Washington State Crop Improvement Association, Greenhouse and "The Land". (Scott-Coman Hall is built: decision 0243.)

**The shops and hotels are painted** in the storybook style (13 December): Walmart, Safeway, Rosauers, Planet Fitness, Village Centre Cinemas, Les Schwab, Gesa Credit Union, Beasley Realty, Esser Sandberg Boyd, the Chevrolet, Jess Ford and Wysup Chrysler dealers, Birch & Barley, South Fork Public House, Zeppoz and the Courtyard, Nendels Inn, Pullman Garden Inn, Quality Inn and Residence Inn hotels, with `brick_hall.py` and `SHOPFRONTS=1`. Residence Inn uses a coarser 12 × 5 grid to stay near the budget. Pictures are in `docs/screenshots/painted-shops-hotels/`.

### After the shops

The apartment complexes don't get models: the house kit builds every building tagged as apartments, about 690 of them, with a row of windows on each floor (decision 0013). The families still left are about 6,800 unnamed houses. Ask Chris which comes next and how he'd like them batched. Houses don't get models: the map builds them from their outlines with `src/houseKit.ts` (decision 0012). Pioneer, Sunnyside, College and Military Hills, West Pullman, the houses north of College Hill and the homes beyond Bishop are done, which covers nearly every street of houses in town; another neighbourhood is one more outline in `STORYBOOK_STREETS`, so ask Chris which is next.

**The offices, schools and SEL campus are painted** in the storybook style (13 December): the 13 Schweitzer Engineering Laboratories buildings (SEL 2350, 2390, 2535 and 2545, One Building, SDAC, the Event Center, Family Center, Manufacturing Facility, SEL University, the Solution Delivery Center and both Zocholl buildings) and Adams Mall, Brian's Body Shop, Community Action Center, Crimson and Gray, Kamiak Elementary, METER Group, the Palouse Discovery Science Center, the Pullman School District office, Regency Pullman, the Schweitzer Wellbeing Center and the UPS Customer Center, with `brick_hall.py` and `SHOPFRONTS=1`. The SEL Manufacturing Facility uses a 24 × 12 grid, and Kamiak Elementary and Regency a 12 × 5 grid, to stay near the budget. Pictures are in `docs/screenshots/painted-offices-schools/`.

## Chris's rules for these families

- **Storybook style (from 12 December 2026).** New models follow [the storybook style guide](../storybook-style.md) (decision 0010): bigger doors, windows and signs, chunky trim, soft bevelled edges, a little hand-made wonkiness and the new colours. The look was approved on the Audian Theater; ask Chris which family to paint first (see above).

- **One PR per batch.** Each PR holds the models, their `LANDMARKS` rows, their `LICENSES.csv` rows and the screenshots. This is unlike downtown, where rows went in a separate list PR.
- **Never add a row without its `.glb` in the same PR.** `landmarkModels.ts` loads every model at once, and one missing file breaks them all.
- **Don't add rows at the very end of a list.** Two open PRs that both append at the end conflict. Insert each batch's rows a different number of lines above the closing `];` in `src/landmarks.ts`, and above the last line of `assets/LICENSES.csv`. So far #239 used the very end, #240 12 lines up and #241 30 lines up. Pick a new distance, such as 50, and check with `git merge-tree --write-tree HEAD origin/<other-branch>`. Both files use Windows line endings (`\r\n`), so scripts must keep them.
- **Shared names** (McDonald's, Starbucks, Columbia Bank, the two Latter-day Saints chapels) work fine: a row is matched to the map building nearest its x, z.
- **Signs:** copy real signs by hand from street photos, using Blender lettering and simple shapes. Nothing from Google goes into the app. If the words can't be read clearly, leave the sign off. Brand logos are not copied: a chain gets its colours (Taco Bell's purple panels, for example), and its letters only if they're readable.
- Base every PR on `main`. Never merge. Before/after pictures go in `docs/screenshots/<folder>/`, and the PR body ends with **How to test**.
- `tools/blender/` is never committed.

## How a batch is made (headless Blender, no Blender window needed)

1. **Outlines:** `node tools/landmark-footprint.mjs "<map name>" --json --at x,z` and `... --grid 4 --at x,z`. These give the outline and ground grid in Blender coordinates (X east, Y north).
2. **Part script:** write `tools/blender/<stem>_part.py`.
   - The first line is `# civic: <title>`. The word "civic" makes the runner add `civic_kit.py`.
   - Next come `OUTLINE = ...`, `GROUND = ...` and `NAME = '<stem>'`.
   - The body starts:
     ```python
     ring = ccw(OUTLINE); g = floor_of(ring, 0.15); F = front_edge(ring, <compass>)
     a, c, t, out, L = wall(ring, F)
     ```
     `<compass>` is the direction from the building to its street, which is the table's heading + 180.
   - The body ends with the usual `body = b.build(...)`, `windows = w.build(...)` and `add_guides(...)`.
3. **Runner:** `tools/blender/storefront_run.py` runs inside Blender (`blender -b --factory-startup -P tools/blender/storefront_run.py -- ...`). Blender is at `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`. It has two commands:
   - `-- export stem1 stem2 ...`: clears the scene and joins `landmark_helpers.py`, `common_part.py`, `storefront_kit.py`, `sign_kit.py`, `civic_kit.py` (if civic) and the part into one Blender Text `<stem>.py`. It runs that text, exports the collection to `public/models/landmarks/<stem>.raw.glb` (Y up, no normals or UVs, modifiers applied) and saves `assets/landmarks/<stem>.blend`. Then run `npx -y @gltf-transform/cli meshopt <stem>.raw.glb <stem>.glb` and delete the raw file.
   - `-- shoot <folder> ox oy stems... -- name cx cy dist tilt heading ...`: builds the stems at their positions from `tools/blender/storefront_positions.json` (stem → [x, z]) and renders Workbench JPEGs for checking.
     - **Camera heading is mirrored:** use 360 − (the table's heading) to see the street side.
     - `tilt` is measured from straight down; 55–66 works well.
4. **Check on the map:**
   - Use the dev server `pullman-live` (port 5173), in a second browser tab.
   - In the page, set the time slider to 750, click "Clear", and move the camera with `pullman.controls.target`, `pullman.camera.position` and `pullman.terrain.heightAt(x, z)`. Remember z points south.
   - For "before" pictures, `git stash push -- src/landmarks.ts`, reload, shoot, then `git stash pop`.

### Street photos

- Open `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=<street point>&heading=<heading>` and wait about 10 seconds. A building's own centre usually finds no photo; the street point does.
- To zoom in, take the `panoid` from the page's address and open `https://streetviewpixels-pa.clients6.google.com/v1/thumbnail?cb_client=maps_sv.tactile&w=900&h=600&pitch=0&panoid=<id>&yaw=<heading>&thumbfov=40`.
- If the pane goes black, close the tab and open a new one.

### Getting the scripts back on another PC

`tools/blender/` isn't in git. Every `.blend` from #239, #240 and #241 holds its complete joined script as the Text `<stem>.py`. Each kit starts with its own header line:
- `# --- shared by these landmark scripts` (common_part)
- `# --- downtown storefront kit`
- `# --- shop sign kit`
- `# --- civic kit`

`landmark_helpers.py` is the text before the first of these. Split one such text at those headers to get the kit files back. The runner itself isn't stored anywhere: rewrite it from the description above (about 100 lines).

Things to know about the civic kit:
- `rect_of(ring)` gives the centre, the long-side direction, the length and the width.
- `roof_on(..., hip=True)` puts a hipped roof on that rectangle. For L- or T-shaped outlines it overhangs badly. Either split the outline into rectangles (as Columbia Bank on Fairmount does) or use `mansard(b, ring, z0, z1, over, mat)` plus `cap` to make a roof that follows the walls.
- Other helpers: `window_run`, `spaced`, `door`, `ring_edges`, `front_edge`, `cone_roof`, `lathe`, `lattice_mast`, `gable_ends` and `fascia_band`. The sign kit adds `wall_text`, `arc_text`, `board` and `disc`.
- Don't put "window" in the name of a material that isn't glass, because night lighting keys on it.
