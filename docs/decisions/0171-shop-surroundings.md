# 0171: Shop surroundings traced by hand

## Context

Chris asked for the parking lots, signs, curbs and bushes round the shops to match the real places. Checked against aerial photos, the shops' buildings sit in the right places, and the bushes from the 2024 lidar survey (0023) stand where the real ones do. The ground round the shops was the problem: OpenStreetMap maps many shop forecourts, yards and back lanes only as their driveways, not as paved areas, so the map drew grass up to the walls. Sunset Mart's whole forecourt, the lot in front of Papa Murphy's, the WSECU lot and the yards round the South Grand Avenue shops were all lawns crossed by thin grey drives.

The map data is rebuilt from OpenStreetMap by `tools/fetch-map.mjs` (and by the weekly data refresh), so any hand edit to `public/data/map.json` would be lost.

## Decision

- **A layer of fixes, kept apart from the map data.** `src/siteFixes.ts` reads one small file per place from `src/sites/`. A place can add:
  - **paved ground**: outlines of asphalt (or gravel or concrete) the map leaves out;
  - **aisles**: lines with parking spaces painted along both sides, without drawing a road;
  - **islands**: curbed islands in a lot, topped with grass, bark mulch or concrete;
  - **curbs**: lines of curb along a lot's edge where it meets the grass.
- **Added as parking lots, just after the map loads**, like the surveyed building tags. So the ground, the painted grass, the trees, the snow and the space lines all treat the traced lots like the mapped ones.
- **Traced by eye** over aerial photos with a 5 m grid, then checked in the game from above and from the street. The photos are only looked at; nothing from them is copied into the project. Each file says in a line what it covers.
- **One file per place**, so pull requests that add different places never touch the same lines.
- **No space under a building.** A traced lot often takes in a shop's footprint, so parking space lines are now left out wherever they would run under any building. This also tidies a few mapped lots elsewhere in town.
- **This first set covers the shops on Bishop Boulevard and South Grand Avenue:** Sunset Mart, Imported Car Service, WSECU, the back lane behind Dollar Tree, DQ and Papa Murphy's, Grocery Outlet and Harbor Freight, Thai Ginger, Old European with Jin's Mart and Texaco and Heritage Auto Repair, the shops by Blaine Street, Phikun's and the liquor store, and Bristol Bay Flooring.
- **A second set covers North Grand Avenue and Chase:** the forecourt shared by Mobil, Cougar Country and Sunshine Laundromat, the lot north of Another Round Brewing's row of shops and the drive along its front, and the lot and drive-through lane round Chase.
- **A third set covers the shops on Stadium Way, near campus and on the east side:** the drive and lanes round Red Bento's row, the big lot behind Minh's row, the yard and small lot at Evergreen Tire, the lots behind The Coug and north of Valhalla, the lot round Domino's, the forecourt shared by Cougs Corner Mart, Tin Tan Tacos and The Land, the lots round Tokyo Seoul and Zoe Coffee and Kitchen, the strip and angled spaces in front of Sella's row, and the lot round Heros and Sports beside Via Family Chiropractic. Mang's Sushi and Lilly Bee's already stand on downtown sidewalks, so they need no file.

## Consequences

- The shops stand on asphalt where the real ones do, with rows of spaces along their aisles, a concrete walk along Grocery Outlet's side, two bark islands in its lot and curbs round the WSECU lot.
- The outlines are hand-traced, so they're good to a metre or two, not exact. Paint the aerial photos don't show clearly (disabled spaces, arrows, hatching) isn't drawn.
- If OpenStreetMap later maps one of these lots, the two will overlap. That draws the same asphalt twice and does no harm, but the file can then be deleted.
- Signs, canopies and other things standing round each shop come with its model, from the street-level notes.
- Tested in `tests/siteFixes.test.ts`: every place file is well formed, paved ground joins the map's lots, aisles paint spaces but no road, no space runs under a building, and islands stand a curb high.
