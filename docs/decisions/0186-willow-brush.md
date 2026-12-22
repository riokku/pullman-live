# 0186: Willow brush and basalt boulders

## Context

The willow brush along the river and creeks (about 14,000 clumps) was still three plain lumps a clump (decision 0016), next to bushes with painted leaves (decision 0177). In winter it turned red-brown but kept its summer shape, though decision 0006 asked for the bare red stems seen in photos. Nothing records a reason: the brush was simply left out when the bushes went bare (decision 0130). The Riverwalk's boulders were one regular shape, repeated.

## Decision

- **Willow sprays.** The brush gets the bushes' leaf cover and near-camera sprays (`leafyBush`, `BushFoliage`), with a fourth painted tile: whips arching up from the foot, with narrow leaves in pairs. The sprays stand up from the clump, leaning out at its sides, instead of lying over it. They fade away between 70 and 190 m, as on the bushes.
- **Bare in winter.** The brush swaps to the bushes' bare stems, narrower, more of them (15) and under half as thick, so they stand up like willow whips, in the red-browns it already had. A faint haze of its outline fades in from 50 to 200 m, farther than for the bushes because the clumps are bigger.
- **Broken basalt.** Basalt cracks into many-sided columns, so the boulders are stumps of columns with chipped edges and slanting tops. There are three shapes, used in turn. The shader paints ragged moss on what faces the sky, and snow there when it snows. Where the boulders and the brush stand is unchanged.

## Consequences

- From spring to fall the brush itself is still 60 triangles a clump. The sprays add 104 (52 on phones), only near the camera.
- In winter a clump near the camera is about 230 triangles instead of 60. In blocks of the town 300 m or more away it is only the haze, 20 triangles (decision 0185).
- A boulder is 33 to 51 triangles, up from 36, with no underside. There are 673, now in three draws instead of one.
- The painted leaf picture is a third wider (512 by 128). The other three tiles are the same, dot for dot.
- Tested in `tests/water.test.ts` and `tests/leafyCrowns.test.ts`.
