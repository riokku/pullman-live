# 0061: Sports fields

## Context

The town's 94 mapped sports fields, courts and tracks were all painted into the ground picture (`src/ground.ts`) as one flat green with a thin, blurry white edge. A tennis court, a running track and a baseball diamond all looked the same. After the grass (0059) and the trails (0060), Chris asked for the sports fields and parking lots across town next. This record covers the sports fields; the parking lots come in their own PR.

## Decision

- **What kind of field it is, from OpenStreetMap.** `tools/fetch-map.mjs` stores each pitch's kind as `s` in `map.json`, read by `tools/sportsFields.mjs`:
  - by its sport (soccer, football, baseball, tennis, pickleball, basketball, volleyball), or as a running track;
  - otherwise by its surface (sand, a track's red rubber, asphalt or concrete, or grass).
- **Laid as crisp patches.** `src/groundPatch.ts` cuts each field's outline along the ground's own triangles, so every piece lies exactly on the ground with no folds poking through. `src/sportsFields.ts` lays all the fields as one surface. The ground picture no longer paints them, but still keeps trees off them.
- **Lines painted to scale, in the shader.** Each field knows which way it lies: the smallest rectangle around it, or, for baseball, home plate, which is the corner the wedge-shaped field fans out from with both sides long and straight. The shader paints, in metres:
  - **Soccer:** mown stripes, the touch and goal lines, halfway line, centre circle, penalty and goal areas, and penalty spots and arcs.
  - **Football:** mown stripes, darker end zones, a line every 5 yards and hash marks every yard.
  - **Baseball:** a checked outfield, a clay infield around a grass square, the mound and home circle, foul lines and bases.
  - **Tennis and pickleball:** a green (tennis) or blue (pickleball) court on a darker green surround, with their lines and a dark net line.
  - **Basketball:** lined asphalt, with keys, free-throw circles and three-point arcs; a half court if the mapped court is short.
  - **Volleyball:** sand with a rope court.
  - **Running track:** a red oval with eight lanes and grass inside; a short track is a plain red runway.
  Lines thin out smoothly with distance, so far fields don't shimmer. Fields that are too small are scaled down to fit.
- **Overlaps.** Courts lie over fields, fields over the track around them, and pickleball courts over the tennis courts they're painted on.
- **Seasons and snow.** The grass on the fields takes the same seasonal tint as the ground's grass. Snow covers the fields, lines and all.

## Consequences

- Each field shows what it's for, crisp at any distance.
- The fields are about 8,600 triangles, quick to build. They are built just after the first view of the map appears.
- The court colours are typical, not checked against each real court. A field with no sport tag is plain mown grass. Tagging it in OpenStreetMap fixes it on the next `fetch-map`.
- `groundPatch` is ready for the parking lots.
- Tested in `tests/sportsFields.test.ts`: the kind rules, the cut to the ground's triangles, the field frames (including home plate), the layers and the shader.
