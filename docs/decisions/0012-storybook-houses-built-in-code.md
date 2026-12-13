# 0012: Storybook houses are built in code from their real outlines

## Context

Pullman has about 6,800 houses. Hand-made Blender models (decision 0010) work for landmarks, but a model per house is far too much work and download. Chris chose to have the map build houses itself, starting with Pioneer Hill: east of Grand Avenue, south of Main Street, up to Bishop Boulevard, about 1,040 houses.

## Decision

`src/houseKit.ts` builds every house in a storybook neighbourhood from its OpenStreetMap outline, inside the same single town mesh as everything else.

- **Roofs.** The outline is split into up to four overlapping rectangles, each with its own pitched roof, so an L-shaped house gets a cross-gabled roof and a T-shaped one a wing. A roof end is a gable wall where it lies on an outside wall, and a hip (a sloped end) where it runs into another roof, so no gable wall pokes out of a neighbouring roof. About one house in five is hipped all round. The 16 outlines that aren't square-cornered get a pyramid roof, or a flat one if hollow-shaped.
- **Look.** Lap siding on a stone foundation, shingle roofs with deep eaves and a cream board along the edge, framed windows, a front door on the wall facing the nearest street, an attic window in tall gables, shutters on about a quarter of the houses and a brick chimney on about half. The ridges and windows are a little crooked on purpose. Siding colours come from a storybook palette, unless OpenStreetMap gives the house's colour.
- **Painting.** Every surface uses a tile of the shared sheet (decision 0011). Two tiles were added for this: `siding` and `shingle`. The painted light (darker low down, warm at the top, shadowed under the eaves) is in the vertex colours, as in the Blender models.
- **Night.** About 60% of windows use the lit teal glass and glow warm after dark. The rest stay dark. These houses don't get the map's made-up lit windows.
- **Where.** Neighbourhoods are outlines in `STORYBOOK_STREETS`. Adding the next neighbourhood is one more outline. The second was Sunnyside Hill, across Grand Avenue (about 1,470 houses). With both hills done, the storybook houses are about 6% of the whole map's triangles: the map draws about 4.8 million in all. The third was College Hill (about 470 houses). Its campus side follows NE Cougar Way, B Street and Spokane Street, so the campus's own buildings stay out. The fourth was Military Hill (about 1,930 houses), north of NW Davis Way and west of North Grand Avenue. It is the biggest so far: it adds about 230,000 triangles, so the map draws about 5.2 million in all. Its north and west edges are straight lines; the streets of houses further west, by NW Parkwood Boulevard, are left for later. The fifth was West Pullman (about 610 houses), those streets further west: between Davis Way and West Main Street / Old Wawawai Road from SW Church Street west, plus the few streets just past Military Hill's and Sunnyside Hill's straight west lines. It adds about 72,000 triangles. Then came the houses north of College Hill, in two pockets (about 320 houses): across Stadium Way (Valley Road, Upper and Lower Drive) and off Terre View Drive (Skyview Drive, Andrus Drive, Henley Court). That area is mostly apartment complexes, the SEL campus and shops along Grand, so its outlines hug the streets of houses: small buildings inside an apartment complex or an office park would otherwise be taken for houses.
- **Shops stay shops.** A building with a shop or restaurant pin inside it stays a plain block, even where the map data tags it like a house (for example DQ, Zoe Coffee and The Coug).

## Consequences

- No extra download: the two new tiles are on the existing sheet.
- About 135 triangles per house on average (most of them windows), so about 140,000 for Pioneer Hill. Building them adds about 0.15 s at startup on a desktop computer. All 6,800 houses would be close to a million triangles, so later neighbourhoods should check the frame rate on a phone and may need a simpler far-away version.
- Every house keeps its true shape and place, but there are no porches, dormers or bay windows yet. Those could come from small Blender pieces later.
- A change to the kit changes every storybook house at once.
