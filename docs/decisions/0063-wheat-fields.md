# 0063: Wheat fields

## Context

Pullman sits in the wheat hills of the Palouse. The 11 crop fields mapped in OpenStreetMap were one flat tan in the ground picture (`src/ground.ts`). The countryside past the edge of the map, which reaches to the horizon, was one flat colour that changed with the season. Up close or from the air, both looked like sand. After the grass (0059), trails (0060), sports fields (0061) and parking lots (0062), Chris asked for the wheat fields next.

## Decision

- **Which fields.** `tools/fetch-map.mjs` now marks farmyards (`f: 'y'`) and orchards (`f: 'o'`), which OpenStreetMap files under farms too. Only the crop fields (unmarked farms) become wheat. Farmyards and orchards stay as they were.
- **Laid as crisp patches.** `src/wheatFields.ts` lays every crop field over the ground with `groundPatch` (from 0061), just below the trails, sports fields and parking lots. Where two mapped fields overlap, the smaller lies just above the bigger, so they don't flicker.
- **Painted like wheat, in the shader:**
  - **Strips where the drill and combine passed.** On hillsides they follow the contours, as on the real Palouse, a strip for every 1.8 m the ground rises. On flat ground they run straight along the field's long side, 12 m apart.
  - **Field by field.** Each field is a little riper or greener than the next, and some lie fallow as brown soil.
  - **Painted fallow soil.** A fallow field is bare tilled earth, a darker brown than the stubble round it: darker damp hollows and paler sun-dried crowns from afar, and closer in, tilled furrows about 0.9 m apart along the passes (round the hill on a slope), each ridge lit on one side and shaded on the other, with clods and crumbs up close. Added later, as part of the storybook ground.
  - **Broad patches** where the crop grew taller or thinner, and close up, brush strokes of stalks along the passes.
  Strips and strokes fade out before they'd shimmer in the distance.
- **The countryside to match.** The same paint goes on the countryside past the edge of the map, cut into wavy fields about 300 m across, each with its own tone and its passes running its own way.
- **Seasons and snow.** The fields take the countryside's season colours: green in spring, gold in summer, pale stubble in fall and grey-brown in winter. Fallow fields: a quarter in spring, a fifth in summer, nearly half in fall and winter. Under snow, every field is white. (Winter changed in decision 0299.)

## Consequences

- The edge of town looks like the Palouse: rolling gold hills striped along their contours, green in spring and patched with brown fallow after harvest.
- The strips follow the map's ground heights (from the lidar survey), not each farm's real passes. Which fields lie fallow is a seeded pick, not this year's real crop.
- Only mapped crop fields change. Open land in the map that isn't tagged as farmland keeps the painted grass. Mapping more fields in OpenStreetMap adds them on the next `fetch-map`.
- The fields are built just after the first view of the map appears. The countryside's paint is part of its own material, so it costs nothing extra to build.
- Tested in `tests/wheatFields.test.ts`: which farms are fields, the surface (lift, stacking, field numbers, way and steepness, facing up), steepness, the seasons and the shader.
