# 0127: Torn-down buildings are left off the map

## Context

The map's buildings come from OpenStreetMap, and a landmark model stands in for some of them. WSU's
Johnson Hall, the 1960 agriculture building on Wilson Road, was torn down in 2022 and 2023, the
biggest demolition in the campus's history. OpenStreetMap still maps it, so the map still showed it,
with its own painted landmark model.

## Decision

- `tools/fetch-map.mjs` keeps a short list of buildings OpenStreetMap still maps that are gone,
  by their OpenStreetMap way id, and leaves them out of `public/data/map.json`. Johnson Hall
  (way 184798720) is the first.
- Johnson Hall's outline is taken out of the map data shipped today, so the change doesn't wait
  for the next full download.
- Its landmark model, its Blender file and their licence rows are removed.

## Consequences

- The lot where Johnson Hall stood is open ground. USDA's new Plant Sciences Building has been
  going up there since 2023; it isn't in OpenStreetMap yet, so it isn't on the map yet either.
- If OpenStreetMap removes Johnson Hall itself, its line in the list does nothing and can go.
