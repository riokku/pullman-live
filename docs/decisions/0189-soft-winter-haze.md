# 0189: A soft haze for bare trees far away

## Context

Far-off bare trees and bushes show the outline of their summer crown as a faint haze (decisions 0129 and
0130). It was drawn as a stipple: about one pixel in three painted solid and the rest left out. On the
hills in winter that read as a checkerboard of black dots.

## Decision

- Browsers draw the map with several samples to each pixel to smooth its edges. The haze now covers some
  of each pixel's samples (`alphaToCoverage`), so every pixel is tinted a little instead of a few fully.
- A slight dither between neighbouring pixels hides the steps from one sample to the next.
- This is only on in winter, while the crowns are bare. In leaf they're drawn exactly as before.
- Where a browser gives fewer than four samples, the old stipple stays.

## Consequences

- No sorting is needed, unlike ordinary see-through drawing, so thousands of trees can overlap.
- Changing to or from winter rebuilds a few shaders once.
