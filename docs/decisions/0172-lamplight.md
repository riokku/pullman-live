# 0172: Lamplight

## Context

Chris shared a picture of a painted harbour village at night and asked for that feeling: warm pools of lamplight in a deep blue night. The map's street lights glowed, but lit nothing round them. Streets, lawns and house fronts stayed the same flat blue right under a lamp, and lit windows were a pale cream.

## Decision

- **Lamps light what's near them.** After dark each street light (reaching 17 m), each of downtown's lamp posts (12 m) and each storybook house's front door (7 m) casts a soft amber pool over the ground, walls, trees and cars near it.
- **Worked out once.** Real lights for the 3,000 street lights alone would be far too slow. `src/lampLight.ts` works the light out as the map loads, into one small picture of the town from above: how lit each spot is, and how high the ground is there. Every shaded surface looks itself up in it, only after dark. Light fades between 2.5 and 9 m above the ground, so roofs and treetops stay in the blue night.
- **Amber windows, bluer night.** Lit windows are a richer amber, the shade at night is a little deeper and bluer, and each lamp is a small bright point in a soft halo.
- **Phones** use a picture half as wide (1024 pixels rather than 2048), so their pools are a little softer.

## Consequences

- Daytime is unchanged.
- The light passes through walls: a lamp in front of a house also lights a little of what's just behind it. Lamps cast no shadows.
- Every house's door light is on, all night.
- Things added to the map after it first appears catch the light too, if they are added in one of the steps in `main.ts` that run after the first view. Materials added later than that don't.
- Tested in `tests/lampLight.test.ts`: the fade, where pools fall, overlapping pools and the map's edge.
