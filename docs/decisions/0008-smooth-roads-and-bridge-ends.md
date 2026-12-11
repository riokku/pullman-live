# 0008: Smooth roads and bridge ends

## Context

Chris saw roads clipping into the ground, and bridges that weren't smooth. Two things caused it:

- **The ground showing through streets.** The ground is a mesh of flat triangles, 8 m across on computers and 12 m on phones. Streets are flat strips laid on it, with a point every 4 m (6 m on phones) along each edge. Where a fold in the ground, such as a crest or the edge of a bank, fell between those points, the ground stuck up through the street. A scan of every street found about 6,000 such spots on computers and phones alike, some poking up nearly a metre.
- **Bridges sitting in a hollow.** The USGS lidar is "bare earth": it removes bridges and the fill under their ends. So the ground at each end of a bridge is partway down the riverbank. Bridges are drawn in a straight slope from the ground at one end to the ground at the other, so most sat 1 to 2.7 m below the street leading onto them, and the street dipped into a hollow just before each bridge.

## Decision

- **Streets clear the ground's folds** (`stripOnGround` in `src/ribbons.ts`). Strips wider than a ground triangle get extra rows of points across, as well as along. Each of the strip's triangles is checked against the ground at a dozen spots inside it, and if the ground stands above it there, that triangle is lifted clear. Everywhere else the street lies on the ground as before. The same goes for road markings, bus route lines and trip-planner lines, which are drawn the same way.
- **Curbs use the street's own edges** (`streetStrip`), so they still stand 15 cm above the street where it has been lifted.
- **Bridge ends are built back up** (`src/bridgeApproaches.ts`). As the map loads, before anything is placed on the ground, the ground at each end of every bridge (footbridges too) is raised to an embankment. The street keeps its own grade from 10 to 24 m out, carried straight back to the bridge (never more than 4 m up). It is level across the street plus 1.5 m either side, then slopes down 1:1, and blends back into the land by 24 m. Everything that stands on the ground (curbs, cars, people, drive mode, the bridges themselves) uses the raised ground, so they all agree.
- **Route lines beside bridges.** Some of Pullman Transit's own route lines cut a corner beside a bridge (the Wheat route at Kamiaken Street runs straight across the creek). Up to 12 m beyond the usual 5 m margin, they now ease down from the deck to the land, rather than dropping into the creek bed.

## Consequences

- The scan now finds 24 spots on computers (23 on phones), all at the ends of a few bridges, none higher than 43 cm. Streets float 25 cm above the ground, so most of those don't show.
- Bridge ends now meet the street level: the Grand Avenue and Kamiaken Street bridges no longer sit in a dip.
- Streets have about 20% more triangles (176,000 to 211,000 on computers). Building the streets and levelling the bridge ends adds about 0.15 s to loading in testing.
- The embankments are made up, not surveyed: they're shaped like a plain road fill, which is what is really there.
- The route lines still follow Pullman Transit's own lines, so where those cut a corner, the line is still off the street. Only how high it's drawn changes.
