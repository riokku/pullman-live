# 0016: Painted water and bank brush

## Context

The style guide (decision 0010) asks for the same painted, storybook finish everywhere. Since decision 0006 the river, creeks and ponds were coloured to match photos of them, but their surface moved in smooth sine-wave ripples, which looked computer-made next to the brushed buildings and trees. The willow brush on the banks was two faceted blobs with no light or shade of their own, and the Riverwalk's basalt boulders were plain grey.

## Decision

- **Water is painted, not rippled.** The water shader now lays long brush strokes along the flow (lighter and darker bands of the same murky grey-green) and scattered dabs of sky colour that come and go as the water drifts downstream, stronger near the camera. Creeks get a thin, pale line of light where the water meets the bank. The sun glints and the ice in snowy weather stay as they were.
- **Bank brush is a clump.** Each willow bush is three overlapping rounded lobes (60 triangles) instead of two blobs, painted with light on top, plain on the sides and cool blue in the shade underneath, like the tree crowns (decision 0014). The map still tints the brush with the season's colours, so it turns gold in autumn and bare and brown in winter as before.
- **Boulders get light too.** The basalt boulders are lit on top with a hint of moss and cool underneath.
- Both use the same brush-stroke finish (`paintedFinish`) as the buildings. Where the water, brush and boulders are placed doesn't change (decision 0006).

## Consequences

- The river, creeks and ponds now read as painted water in the same style as the rest of the map.
- The brush costs 60 triangles a bush, up from 40; there are only a few thousand bushes, drawn as one instanced mesh, so the cost is small.
- The painted strokes drift downstream at the same speed the ripples did, so the water moves no more than before.
