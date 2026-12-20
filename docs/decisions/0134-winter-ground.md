# 0134: Winter grass and snowy ground

## Context

After the trees and bushes got proper winter looks (decisions 0129 to 0133), Chris asked for the
grass and ground to look better in winter. In winter without snow, the grass was the summer green
with its colour drained out: a dull grey-green that read as drab rather than wintry. When it
snowed, the ground became one flat white sheet, with no drifts and no shading of its own.

## Decision

- **Dormant grass.** In winter the painted grass (`src/paintedGrass.ts`) goes dormant, as lawns
  and verges in Pullman do from December to February. It's a patchy mix in broad drifts, tens of
  metres across: straw tan, dull olive, and green holding on in places. Close up, pale straw
  strokes run through it. It keeps the painted light and shade. `DORMANT` sets how dormant each
  season is (only winter, for now).
- The seasons' winter tint for the ground is lighter (`GROUND.winter` in `src/seasons.ts`), since
  the dormant paint now does most of the work. It only dulls what green is left.
- **Snow with shape.** Snowy ground (the seasons' ground shader) now has:
  - soft drifts, tens of metres across, bright on their backs with blue-tinted dips between;
  - faint ripples laid by the south-west wind, close up;
  - tiny sparkles right by the camera.
  The painted hills' sun and shade still go on top, so slopes and hollows still read.

## Consequences

- Winter without snow looks like a real Palouse winter: tan and olive, not faded summer.
- Snowy views read as snow lying on land, not as a white sheet.
- All of it is a few extra lines in the ground shader. Drawing cost is otherwise unchanged.
