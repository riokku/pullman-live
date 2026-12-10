# 0004: Holiday decorations

## Context

Chris picked "holiday touches by date" from a list of fun ideas for the driving game, and chose to show them on the whole live map, not only while driving. Each holiday comes in its own small pull request; December is first.

## Decision

- `src/holidays.ts` decides the holiday from Pullman's date (`holidayFor`). December runs from 1 December to 6 January. Adding `?holiday=december` to the address shows it on any date, and `?holiday=none` hides it, for previews and screenshots.
- December has three parts, all simple shapes drawn in code like the street props:
  - **String lights** along the eaves of about half the houses and most downtown shops, chosen from each building's outline so the same houses light up every time. Each house picks a look: many colours, warm white, or a single colour. The bulbs hang in sagging swags and twinkle a little. By day they're small coloured dots that fade out with distance, so the town isn't speckled. After dark they glow, and stay big enough to twinkle across town.
  - **Snowmen** out in front of one in seven lit houses, only on open ground.
  - **A big lit tree** downtown, in the first open spot (clear of roads and buildings) near where Main Street meets Grand Avenue, with lights winding round it and a star on top.
- The lights hang at each building's real eaves height. `buildings.ts` shares its eaves calculation (`eavesOf`) so they stay in step with the roofs.
- Nothing is built until a holiday comes round. The decorations are added after the first view, one frame's work, and use three draw calls: one for all the bulbs, one for the snowmen and one for the tree.

## Consequences

- Everyone checking buses in December sees the decorations. That's intended: Chris wanted the map to feel alive.
- About 55,000 bulbs are drawn as one set of points. It's cheap, but the most of anything on the map, so later holidays should stay as light.
- Landmark models get no lights, because they aren't simple outlines.
- In drive mode (Chris's next pick), snowmen are smashable and the tree is solid. A snowman you hit bursts into lumps of snow and a puff of powder with a soft whump, counts as a smash in the free drive tally, and gets a word from your passenger. The car barely slows and isn't dented. They're all built back up when you stop driving. The tree is a solid circle at its lowest branches: the car bumps off it like a big tree, without grinding sparks, and the tree rocks away from the knock and springs back upright, lights and all.
- The decorations are stand-ins. They can be replaced by Blender models in an art session, as the street props can.
