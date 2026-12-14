# 0050: The sidewalks around town

## Context

Chris asked for the neighbourhoods across town to be polished, sidewalks included. Outside downtown, every sidewalk was painted onto the one big ground picture, which holds only about one dot per metre or two. Up close, each was a soft pale smudge along the street, with no edges or joints. Downtown Main's sidewalks were already their own surface (decision 0037).

`curbs.ts` already works out each street side: a sidewalk right behind the curb (`y`), a curb with a sidewalk path OpenStreetMap maps past the grass (`s`), or a country road with neither (`n`). Where OpenStreetMap doesn't say, it guesses from the buildings along the side. That gives about 196 km of sidewalk behind curbs, and OpenStreetMap maps about 44 km of sidewalk paths.

## Decision

- **Concrete slabs of their own.** `src/neighbourhoodSidewalks.ts` lays each sidewalk as a thin strip on the ground, 6 cm over it, following its slopes. It is lifted clear of the ground's folds the same way the streets are, so grass can't poke through on hillsides.
- **Where:** along every mapped sidewalk path (1.8 m wide, as painted before), and right behind the curb on each side marked `y` (1.6 m wide). Sides marked `s` already have their mapped path, and `n` sides have none.
- **Painted concrete.** One slab, drawn in code, repeats along each strip: pale concrete with a faint mottle, edges a little darker, and a joint across every 1.5 m.
- **Downtown keeps its own.** Inside a box around downtown Main (x −380 to 25, z 55 to 255), nothing changes: Main's sidewalks are decision 0037's, and the rest stay painted. Outside it, the ground painter no longer paints the sidewalks, so no pale halo shows around the slabs.
- **Snow.** In snow they whiten, a little less than the ground, as downtown's do.
- Where two sidewalks cross at a corner, they lie a few millimetres apart in height, so their joints don't flicker.
- Built with the streets and curbs, in about a tenth of a second: about 170,000 triangles in one mesh.

## Consequences

- Sidewalks across town have crisp edges and joints, and the streets read as streets up close.
- Where `curbs.ts` guesses a sidewalk that isn't really there, it now shows more clearly; the guess hasn't changed.
- Driveways and service roads are drawn above the ground, over the sidewalks.
- Tested in `tests/neighbourhoodSidewalks.test.ts`.
