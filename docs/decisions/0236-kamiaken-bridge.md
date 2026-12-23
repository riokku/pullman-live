# 0236: The Kamiaken Street bridge, and sidewalks on the street bridges

## Context

The bridge by Porchlight Pizza (built in 1930) has a historic cast-concrete balustrade and lantern pillars. The map drew cream walls along the street, with wooden footbridges behind green railings on both sides and a third one half in the street. OpenStreetMap maps each sidewalk that crosses a bridge as a footbridge of its own, so the same planks lay beside every street bridge with sidewalks.

## Decision

- **One deck.** In the aerial photos every one of those sidewalks is the edge of the street's own deck. A footpath bridge that runs alongside a street's, up to 4.6 m from its edge, is now drawn as a raised concrete walk behind a kerb, with the bridge's railing on its outer side and a short slope down to the sidewalk at each end (`src/bridgeWalks.ts`). This changes ten other street bridges too: two each on North Grand, State Street, East Main and Bishop, and one each on Spring Street and Terre View Drive, all checked against the aerial. None of the planks beside Kamiaken Street were real. The separate footbridges, such as Pine Street's and the Riverwalk's, stay.
- **Kamiaken Street's balustrade**, from photos on The Clio (1936, 1937, 2018) and Waymarking (2021): a wall with a small arched opening every 60 cm under a heavy rounded coping, and pillars with a panelled pedestal, a tapering square post and a black iron lantern. A short length turns to meet Porchlight's corner. The lanterns glow after dark in place of the usual street light.
- **Its true length.** The deck is about 26 m long and starts south of the crosswalk; the map's was 33 m. `src/sites/south-fork-bridge.ts` traces that and the walks over the aerial photo.

## Consequences

- The bridges have about 44,000 fewer triangles than before (133,500, from 178,000), because the planks beside the streets are gone. The lanterns' glass is one small extra mesh. Nothing new is downloaded.
- Surveyed bushes that would grow up through a walk are left out. Snow now lies on the bridges' walks and railings.
- Estimated: all four corners have a pillar (photos show the one by Porchlight), the heights (scaled from Porchlight's front), and the west walk, about half a metre narrower than it looks from the air.
- Where a sidewalk turns a corner right at a bridge's end (Bishop Boulevard by the creek), a little grass still lies over the end of the walk.
- The other street bridges keep the plain cream parapet: no street-level photos of them were found.
