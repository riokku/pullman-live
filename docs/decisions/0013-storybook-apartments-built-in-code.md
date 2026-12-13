# 0013: Storybook apartment buildings are built in code too

## Context

After the shops, Chris asked for the apartment complexes. The map data has about 690 buildings tagged as apartments (about 150 complex names), all over town but mostly north of College Hill, along Terre View Drive and south-east of campus. Almost none has a real height: the map gives nearly all of them 11 m. They were plain beige blocks with a grey flat roof and made-up lit windows at night. A Blender model for each would be far too much work, and most are simple rectangles, much like the houses that `src/houseKit.ts` already builds (decision 0012).

## Decision

The house kit builds apartment buildings as well, as storybook houses with more floors.

- **Which buildings.** Every building tagged `apartments`, all over town at once, unless it has a hand-made model, a shop pin inside it, or is 22 m or taller. Dormitories and hotels are left as they are. A tiny one (under 60 m²: mailbox shelters and sheds inside a complex) gets one floor, like a shed.
- **Floors.** About one floor for every 2.9 m of the map's height, from 2 to 6: the usual 11 m makes three floors. The pitched roof sits on top, so the building stands a little taller than before.
- **Look.** The same painted siding, stone foundation, shingle roofs and deep eaves as the houses. Each floor has its own row of framed windows, about one every 3.8 m, with a painted band between floors. The wall facing the nearest street has an entry door every 16 m or so, with windows on the stair landings above. Colours come from the houses' siding and roof palettes, so the complexes are as cheerful as the streets of houses around them. About one in three has a hipped roof all round. No shutters or chimneys.
- **Night.** As on the houses, about 60% of the windows glow after dark.

## Consequences

- No extra download: everything uses tiles already on the shared sheet.
- The town's buildings go from about 820,000 to about 1.02 million triangles (about 300 for each apartment building). The first try had shutters and a window every 3.2 m and doubled the buildings' triangles, so they were dropped.
- A change to the house kit now changes the apartment buildings too. A house (one floor) is built exactly as before; a test checks that.
- Big complex outlines (University Crossing, for example) get up to four roofs like an L- or T-shaped house; any odd corner left over gets a flat roof at the eaves.
- No balconies, outside stairs or carports yet. Those could come later, as kit pieces or small Blender models.
