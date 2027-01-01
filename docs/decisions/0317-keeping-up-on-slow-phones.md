# 0317: Softening the picture when a device can't keep up

## Context

The food fight already drew with fewer dots on a device that couldn't keep up. The map and the driving game didn't: a slow phone just stuttered. The fight's rule also softened phones saving their battery, which draw 30 pictures a second however few dots they have, for nothing.

## Decision

One rule for everything, in `src/keepUp.ts`, replaces the fight's own:

- If it's drawn fewer than 45 pictures a second for two seconds without a break, the picture goes down a step: 85%, 72%, then 60% of its full sharpness. A single hiccup doesn't count.
- If going all the way down hasn't made it at least an eighth quicker, the dots weren't the problem. It goes back to full sharpness and leaves it there.
- After 20 smooth seconds it sharpens a step. If that makes it slow again, it steps back and doesn't try that step again.
- It starts afresh after the start screen or a loading screen.

Words, buttons and cards are part of the page, not the picture, so they stay sharp.

## Consequences

- Slow phones trade a little sharpness for smoother moving. Quick devices never notice.
- It can't help when the slow part isn't the drawing of dots, such as a slow processor.
- It has been tested with pretend slow devices, not a real one. The speeds and steps are the numbers to adjust if a real phone looks too soft or still stutters.
