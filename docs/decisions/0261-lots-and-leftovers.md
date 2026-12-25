# 0261: One surface for lanes and lots, and the last strip of Military Hill

## Context

Decision 0256 laid lanes and lots as one asphalt in people's yards. In shop, office and campus lots the lanes still showed as pale planks. It also left some bushes on sidewalks, one house that has been pulled down, and the eastern foot of Military Hill.

## Decision

- **Lanes are part of the lot, town-wide.** Where a mapped service lane crosses a paved lot, it is laid with the lot's own asphalt (`src/lanesOnLots.ts`). Painted spaces, crosswalks and concrete drives stay. In winter the lot is ploughed evenly, with no wheel tracks along the lanes.
- **Bushes step back like the trees.** Of 84,771 bushes, 1,275 move off streets, curbs and sidewalks. Another 34 are taken away, as they stood out on the asphalt or had nowhere clear to go (`src/streetTrunks.ts`).
- **A pulled-down house is gone.** The house near 1232, 1934 (OpenStreetMap way 917582774) is out of the map data, and `tools/fetch-map.mjs` skips it when the map is fetched again. Rubble lies in its place.
- **No traced outline crosses itself.** Three did: a terrace on Sunnyside Hill and two campus walks. A test now checks every yard and lot.
- **The eastern foot of Military Hill is traced**, from the houses round NW Windus Street down to North Grand Avenue: 30 driveways, 9 front walks, 15 pads and yards (`src/yards/militaryHillFoot.ts`) and 19 paved lots (`src/sites/military-hill-foot-lots.ts`). The lot behind the long store on North Grand Avenue now follows its real edge.

## Checked against photos

Every new driveway and lot was drawn over Esri's aerial photo and looked at. Nine views from the air were compared with the same views of the photo, and others looked at from low down and in snow. The photos were only looked at; none is in the project.

## Consequences

- Shade hides six houses in the new strip, and the wooded blocks to its south-east that College Hill's tracing had already left. They keep the rule's driveway.
- Real bushes that stood close to a road may now be up to a few metres off.
- Some 156 surveyed bushes stand on the railway line. They were there before and are left as they are.
- Rubble uses the gravel surface, which is greyer than the pale earth in the photo.
- The lot beside the long building at 365, -690 has no painted spaces yet; the photo shows two rows.
- The big gravel lots by North Grand Avenue's bend are laid as worn asphalt, the nearest match.
