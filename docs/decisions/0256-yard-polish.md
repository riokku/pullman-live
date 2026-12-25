# 0256: Polishing the traced yards, and tracing the last pockets of houses

## Context

Decisions 0249 and 0252–0255 traced most of the town's driveways and yards. Comparing them with the photos showed some flaws, and five areas still had driveways placed by rule.

## Decision

- **One asphalt per lot.** Where the map's service lane, or an asphalt driveway, runs on a traced asphalt lot, it is laid as part of that lot (`src/lotLanes.ts`). Lanes used to show as pale planks. Lots also reach the street's curb.
- **Real islands in the turning circles.** All 99 on the map were looked at. Seven have an island: Nicole Court's two (grass, with a tree or a small spruce), Carolstar Drive (grass), Earthtone Court and Jamar Street (bark), Capri Court and Verona Drive (concrete). Four circles were widened to their real size (`src/sites/street-circles.ts`).
- **Trees out of the street.** The survey marks the top of a tree's crown, which often leans over the road. About 1,300 of 48,000 trees step back behind the curb or sidewalk, by 0.9 m typically and 4.3 m at most (`src/streetTrunks.ts`).
- **Street lights** no longer stand in round street ends (six poles).
- **Eight driveways that stopped short of a road** are joined to it: two were drawn back to front, the rest open onto a wider street end or a pad. None was shortened.
- **Five more areas traced**, each in its own file in `src/yards/`: Military Hill's northern streets, its western edge with the trailer park, Valley Road, the Skyview Drive cottages and the houses beyond Bishop Boulevard. Together that is 982 driveways, 46 front walks, 145 lots, pads and paths, and three pools.

## Checked against photos

Every new driveway was drawn over Esri's aerial photo and looked at, including those a script had nudged clear of our house outlines. Seventeen views from the air were compared with the same views of the photo, and others looked at from low down and in snow. The photos were only looked at; none is in the project.

## Consequences

- Where trees or shadow hide a yard, the house keeps the rule's driveway: 66 houses in northern Military Hill, 33 on its western edge and 69 around Valley Road, a wooded hillside.
- Not traced: the eastern foot of Military Hill, next to downtown (done since, in decision 0261).
- The Skyview cottages have no driveways of their own, only shared car parks. The planted fingers between their parking bays, and the painted lines, are left out.
- Partly a guess: two driveways' last few metres under tree shade (College Hill, near 556, −629; Military Hill, near −545, −890).
- An island at 2197, −1506, where three lanes of an apartment car park meet, is left out: it isn't a street's turning circle.
- The photo shows one house beyond Bishop Boulevard (near 1232, 1934) has been pulled down. It is off our map since decision 0261.
- Some circles' curbs are drawn rounder than the real ones, which flare into the street.
