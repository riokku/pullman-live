# 0013: Storybook apartment buildings are built in code too

## Context

After the shops, Chris asked for the apartment complexes. The map data has about 690 buildings tagged as apartments (about 150 complex names), all over town but mostly north of College Hill, along Terre View Drive and south-east of campus. Almost none has a real height: the map gives nearly all of them 11 m. They were plain beige blocks with a grey flat roof and made-up lit windows at night. A Blender model for each would be far too much work, and most are simple rectangles, much like the houses that `src/houseKit.ts` already builds (decision 0012).

## Decision

The house kit builds apartment buildings as well, as storybook houses with more floors.

- **Which buildings.** Every building tagged `apartments`, all over town at once, unless it has a hand-made model, a shop pin inside it, or is 22 m or taller. Dormitories and hotels are left as they are. A tiny one (under 60 m²: mailbox shelters and sheds inside a complex) gets one floor, like a shed.
- **Floors.** About one floor for every 2.9 m of the map's height, from 2 to 6: the usual 11 m makes three floors. The pitched roof sits on top, so the building stands a little taller than before.
- **Look.** The same painted siding, stone foundation, shingle roofs and deep eaves as the houses. Each floor has its own row of framed windows, about one every 3.8 m, with a painted band between floors. The wall facing the nearest street has an entry door every 16 m or so, with windows on the stair landings above. Colours come from the houses' siding and roof palettes, so the complexes are as cheerful as the streets of houses around them. About one in three has a hipped roof all round. No shutters or chimneys.
- **Night.** As on the houses, about 60% of the windows glow after dark.
- **Walkways and outside stairs** (added on 13 December, after Chris asked for them). On the street side, each upper floor has a wooden walkway 1.5 m deep along the whole wall, with a cream railing, posts down to the ground about every 6 m, and a front door on every floor above each entry. A flight of outside stairs climbs along the wall just beyond the walkways from the ground to each upper floor, with a gap in the railing where it arrives. A street side shorter than 10 m, or too short for the stairs, keeps plain doors and windows.
- **Balconies.** On the other long walls (8 m or more), every third window on the upper floors becomes a tall glass door onto a little wooden balcony, 2.3 m wide and 1.15 m deep, with a railing round its three open sides.

## Consequences

- No extra download: everything uses tiles already on the shared sheet.
- The town's buildings went from about 1.41 million to about 1.61 million triangles (about 300 for each apartment building). The first try had shutters and a window every 3.2 m and added three times as many, so those were dropped. (This note first gave 0.82 and 1.02 million: those were counted before the map had finished building. The increase was right.) The walkways, stairs and balconies add about 150,000 more, to about 1.76 million (a 40 m, three-floor building is about 680).
- A change to the house kit now changes the apartment buildings too. A house (one floor) is built exactly as before; a test checks that.
- Big complex outlines (University Crossing, for example) get up to four roofs like an L- or T-shaped house; any odd corner left over gets a flat roof at the eaves.
- No carports, patios or stair roofs yet. Those could come later, as kit pieces or small Blender models.
- The stairs always start at the same end of the street side (where the wall begins, going round the building anticlockwise seen from above), so they don't all face one way across town, but a building can't choose.
