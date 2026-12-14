# 0058: Metal street-light poles on the newer streets

## Context

Every street light stood on a brown wooden utility pole (see `0052-street-light-poles.md`). That suits Pullman's older neighbourhoods, but the subdivisions built since then mostly have slim metal poles. Chris chose "Metal in newer areas": newer neighbourhoods get slim grey metal poles, and older parts of town keep wooden ones.

That needs to know which streets are newer. OpenStreetMap doesn't record when a street was built, and no aerial photos of Pullman from the 1980s or 1990s are freely available (the NAIP photos start in 2003). The closest free record is the USGS's 1975 map of the Pullman quadrangle, which is an orthophotoquad: an aerial photo of the town with the map's grid on it, in the public domain.

## Decision

- **"Newer" means "not there in 1975".** `tools/fetch-street-ages.mjs` (`pnpm fetch-street-ages`) downloads the 1975 photo once and checks today's minor and major streets against it, in 40 m stretches. A stretch is *seen* if the photo shows a pale paved strip along it, at least 35 grey levels brighter than the ground 12–20 m either side, within 6 m of where the street is today (the old map's fit isn't perfect); or if the photo is dark all across it, as on the old tree-lined streets, whose shade hides the pavement.
- **By neighbourhood, not street by street.** The map is split into 50 m squares. A square is newer when fewer than half the stretches within 150 m of it were seen. So a single street that happens to read badly doesn't change its neighbourhood, and a new street's poles match its neighbours'.
- **The north edge.** The photo stops at 46.75° north, about 400 m short of the map's northern edge. The 1964 Albion map shows only fields and the highway there, so streets beyond the photo count as newer.
- **The data.** `public/data/street-ages.json` (about 11 KB) holds the grid as rows of `0`s and `1`s. `src/streetAges.ts` looks a spot up; off the grid counts as older. Of 5,121 stretches of street, 3,077 show in the photo, and about 840 of the 3,020 light poles stand in newer neighbourhoods.
- **The metal pole.** Built in code in `src/streetLightPoles.ts`, in the storybook style: a smooth, slim grey pole a little shorter than a utility pole, tapering from 0.11 m to 0.075 m, on a darker grey foot, with a rounded cap. The arm, lamp head and glowing lens are the same as on the wooden poles. About 280 triangles; the metal poles are their own instanced mesh.

## Consequences

- The newer subdivisions (on the west and south-west sides, in the south towards Bishop Boulevard, on the hills east of campus and along the north edge) have metal poles; old town, College Hill, Pioneer Hill, Sunnyside Hill and Military Hill keep wooden ones.
- It is approximate. A neighbourhood built between 1975 and 1990 counts as newer, and the edge between older and newer squares is only as sharp as the 50 m grid and the 1975 map's fit. The photo is used only to make the data file and isn't committed.
- To change where the line falls, adjust the thresholds at the top of `tools/fetch-street-ages.mjs` and re-run it; `--picture` draws `tools/.cache/street-ages.png` to check by eye.
- Tested in `tests/streetAges.test.ts` (the grid lookup, and real streets on both sides) and `tests/streetLightPoles.test.ts` (metal or wooden as asked, every light keeping its lens, and both models' size).
