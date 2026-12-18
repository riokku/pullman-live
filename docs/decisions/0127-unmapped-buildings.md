# 0127: Buildings OpenStreetMap doesn't map yet

## Context

The map's buildings come from OpenStreetMap. USDA and WSU opened the Plant Bioscience Research
Building on 14 October 2026, on Wilson Road where Johnson Hall's main wing stood until it was torn
down in 2022 and 2023. OpenStreetMap still only shows its building site, so the map showed lawn.

What OpenStreetMap calls Johnson Hall, the low wing along Wilson Road, still stands: WSU's
September 2026 campus map labels it "Johnson", with the new "ARS/WSU" building north of it. It
stays on the map.

## Decision

- `tools/fetch-map.mjs` keeps a short list of buildings standing today that OpenStreetMap doesn't
  map, with their outlines in map metres, and adds them to `public/data/map.json`. The new building
  is the first; its outline is also added to the map data shipped today.
- Its outline comes from WSU's campus map and the aerial view, looked at only, never traced or
  shipped: about 76 × 26 m, square to the map, against Vogel's north-east corner, with Johnson
  about 16 m to the south.
- Its look comes from the aerial view and the news of its opening (four floors, about
  100,000 sq ft): brick with rows of punched windows, a cream plant room over the west half of
  the roof and a louvred screen beside it, built by `docs/painting/ars_plant_bioscience.py` as a
  landmark model.

## Consequences

- No photo of the finished building could be read, so its entrances and the detail of its walls
  are a best guess. Better photos can sharpen them later.
- Once OpenStreetMap maps the building, its line in the list should go, so it isn't there twice.
