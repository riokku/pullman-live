# Measuring a hill's houses

These scripts work out the real shape and colour of every roof in a neighbourhood, and write them to a file for each hill in `roofs/`. All the hills are then packed into `public/data/house-roofs.json`, which the map builds the houses from (decisions 0248, 0251 and 0257). They are run once for each hill, by hand; the browser never calls USGS or Esri.

```
node tools/house-survey/run.mjs military-hill
```

That runs every step. Give step names after the hill to run only those again, such as `fit colour write`.

| Step | What it does | From |
| --- | --- | --- |
| `houses` | Lists the hill's houses, their outlines and the ground under them | The map's own data and rules |
| `lidar` | Keeps the lidar points near each house | USGS, survey of 2024 |
| `photo` | Reads the aerial photo round each house | Esri World Imagery |
| `fit` | Fits gables, hips, slopes, flat roofs, dormers and chimneys to the points | `roofs.mjs` |
| `colour` | Reads each roof's colour on its sunny side | The photo |
| `write` | Tidies up, puts in `corrections.mjs` and writes the hill's file in `roofs/` | |
| `pack` | Packs every hill's file into the one the browser loads | |

Then look the result over:

```
node tools/house-survey/check.mjs military-hill
node tools/house-survey/check.mjs military-hill -448,-590 -367,-585
```

The first lists the houses that look wrong and draws sheets of every house from above, photo beside roof. The second shows the houses nearest some spots, bigger. Put anything wrong right in `corrections.mjs` and run `write pack` again. A single line in `roofs/` can also be changed by hand, and then only `pack` is needed; note it in `corrections.mjs` as well, or the next `write` undoes it. College Hill's file has such lines: don't run `write` for it.

## A new hill

1. Its outline has to be in `src/houseKit.ts`. Add a line for it to `HILLS` in `shared.mjs`.
2. Run the steps, check the sheets, and make corrections.
3. Add its number of houses to `tests/houseSurvey.test.ts`.
4. Run that test: it checks that every line finds its house and that garage doors have a wall to go in.

## Good to know

- Everything read or worked out is kept in `tools/.cache/house-survey/`, which isn't committed. Set `HOUSE_SURVEY_CACHE` to keep it somewhere else, such as outside a synced folder.
- The lidar download is the slow step: USGS sends it slowly, about 45 MB for every 700 m square.
- Lidar and photo are both seen from above. They say nothing about walls, windows, doors or porch posts. Those stay the kit's guesses unless someone writes them in `FACTS` in `src/houseSurvey.ts`.
- When the map data is fetched again and an outline changes, that house's line no longer finds it, and the kit builds it until the hill is run again.
