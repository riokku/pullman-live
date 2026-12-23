# 0212: Big store walls and flat roofs

## Context

The biggest shops built from map data had blank backs and sides: one flat colour between thin piers. The largest flat roofs, on stores, schools, offices and the hospital, were plain pale sheets. Up close, long walls also showed rings and ripples in their brush strokes.

## Decision

- **Big stores** (shops over 900 m²) always have warm painted walls. Every wall but the entrance has a tall stone base, piers with caps, a framed two-tone panel in each 7 m bay, and a coloured band under the cornice. The back gets up to three loading doors and a side door, long sides get a side door, and walls facing the front's way get windows under awnings.
- **Long barns and warehouses** (32 m and over) get steel posts between their windows and a loading door on one side.
- **Flat roofs** are drawn by the graphics card (`src/flatRoofs.ts`), like the roof tiles: sheets with seams, broad stretches in other shades, rain stains and mended patches. The seams fade with distance. Bigger roofs have more and larger units.
- **Roof colours** of twelve of the biggest buildings were looked up in aerial photos (`surveyedRoof` in `src/buildingSurvey.ts`).
- **The ripples** came from measuring strokes along a wall by the direction it faces, which is slightly rough from pixel to pixel. Hundreds of metres from the middle of town that shifted the strokes by metres. Strokes are now measured east and south and blended (`src/storybook.ts`).

## Consequences

- About 6,900 more triangles, 0.5% of the generated buildings. Building them takes no measurably longer.
- The stroke fix changes every painted wall in town slightly, hand-made models included.
- The doors, windows, bands and roof patches are invented. Only the twelve roof colours are from photos, one colour each, though several real roofs have two and some are pitched.
- Hand-made models keep their own walls and roofs. Zeppoz on Bishop Boulevard is one, so its long wall loses its ripples but stays blank.
- Tested in `tests/shopKit.test.ts`, `tests/flatRoofs.test.ts` and `tests/outbuildingKit.test.ts`.
