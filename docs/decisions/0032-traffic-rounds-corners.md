# 0032: Traffic rounds corners, slows for them and signals

## Context

The made-up traffic and the people out walking follow the street and path lines from the map data (`ambient.ts`). Each line is a chain of straight stretches, and everyone keeps to the right of the line: cars 2.2 m, people 0.6 m. At the end of a stretch they switched straight onto the next one. Where the street turned, the spot 2.2 m to the right of one stretch was not the spot 2.2 m to the right of the next, so a car turning a square corner leapt about 3 m sideways in one frame. Its nose then swung round after it, and it took the corner at full speed. Chris asked for the traffic to look as smooth and lifelike as the storybook style.

## Decision

`src/corners.ts` holds the rules, and `ambient.ts` follows them:

- **Rounding corners.** Everyone knows the point they came through and the point they go on to, so they follow a smooth curve from one stretch onto the next. The curve starts and ends in their lane, up to 7 m either side of the corner and never more than half a stretch, so the curves at the two ends of a short stretch don't overlap. It bends towards where the two lanes meet, so a right turn hugs the corner and a left turn swings through the middle of the junction. At a dead end it swings round and back into the other lane. People round the corners of the paths the same way.
- **Slowing for corners.** A car takes a turn at a speed that keeps the sideways pull gentle (about a quarter of g): a square corner at about 10 mph, a gentle bend at full speed. It brakes gently before the turn and pulls away after it, with its brake lights on as it slows, and the cars behind queue as they already do.
- **Turn signals.** From 30 m before a turn of 25° or more at a junction (a point where three or more streets meet) until it's round, a car blinks the headlamp and tail lamp on that side amber, 1.5 times a second, each car in its own time. A bend in the road without a junction gets no signal.

## Consequences

- No more sideways leaps at corners: each car's position and heading change smoothly all the way round.
- The traffic is a little slower overall, as real traffic is, since it slows down for corners.
- The rules are tested in `tests/corners.test.ts` (lanes at each end, no jumps, right and left turns, dead ends, speeds and the blinker).
- The turn signals use the lamps the storybook cars already have (`_lamp` and `_tail` parts), so a new car look gets them for free.
