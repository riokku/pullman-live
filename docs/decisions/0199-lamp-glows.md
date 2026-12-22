# 0199: Whole, softer glows on car lamps

## Context

A lamp's glow is a flat disc facing the camera, as deep as the lamp itself. The bumper, the bodywork and the road in front of that depth sliced pieces off it. Traffic cars also had one headlight glow in the middle of the nose, and every traffic glow was 2.4 m wide, so up close it covered the back of the car.

## Decision

- A glow is drawn where it was on the screen, but tested for depth as if it stood in front of its lamp by about its own size (`glowPlace` in `src/lampGlow.ts`). A whole car in the way still hides it. Traffic and the driven car share this.
- Traffic cars have two headlamps, and all four glows sit close to the modelled lamps (decision 0196).
- Traffic glows are 0.95 m wide close up and grow to the old 2.4 m by 90 m away, so distant traffic still shows. From far off the two headlamps run together, so each is drawn about half as bright.

## Consequences

- One more point per car, in the same single draw.
- The places are one average for the three traffic cars, up to about 15 cm from the real lamps. Tested in `tests/lampGlow.test.ts` for the tail lamps.
