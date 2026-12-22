# 0190: Painted concrete curbs and walls

## Context

The streets, sidewalks and grass are painted, but the curbs beside them were plain grey slabs. They show
most from the sidewalk side: a street is laid clear of folds in the ground, so its curb's back usually
stands about 0.45 m above the land beside it, and over a metre in a few places. The two concrete retaining
walls OpenStreetMap maps, and the caps on the estimated stone ones (decision 0070), were plain too.

## Decision

- **One painted finish** (`src/paintedConcrete.ts`) for all of them, drawn in the shader with no pictures to
  download. Concrete is cast in lengths (3 m for curbs, 3.6 m for walls, 1.5 m for caps) with a joint
  between, each length its own tone. The top edge is worn pale, the foot is damp, and there are a few chips
  and some moss.
- **Board marks on tall faces.** A face more than about 0.6 m tall is painted as a wall: a plain cap with a
  shadow under it, then the marks of the boards it was cast against, and rain streaks.
- **Stone retaining walls** keep their painted stones and gain a damp, mossy foot, shade under the cap, and
  lighter and darker stretches.
- **Each corner carries its place on the concrete** (`aCast`: how far along, how far below the top, how
  tall). World position can't say how far along a bending curb a point is, so joints would jump at bends.
- **Detail fades out** where a pixel is bigger than it. Joints and board marks thin out exactly as much as
  they shrink on screen, so they don't shimmer.
- **Ends closed.** A curb at least 0.3 m tall was open at its ends, showing it was hollow. Now each has an
  end face.

## Consequences

- No new meshes or draw calls. The end faces add about 9,000 triangles to the curbs' 362,000 (2.5%).
- Curbs now share corners between faces: about 270,000 corners in place of 1,087,000, so they take roughly
  half the memory even with the new information.
- The snow on the stone walls' caps still lies over the paint. Curbs stay clear in snow, as before.
- The curbs round lot islands, bulb-outs and planting strips, and the bridges, keep their own materials.
