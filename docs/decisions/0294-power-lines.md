# 0294: Power lines on the older streets

## Context

Pullman's older streets are lit from wooden utility poles (decision 0052), but ours stood bare, like telegraph poles nobody had finished. Overhead wires are a big part of how those streets really look.

## Decision

- Wires run down one side of each older street (`src/powerLines.ts`): three on a crossarm and a thicker phone line lower down. They use the street lights' own poles on that side, with plain poles between, so each span is 38 to 60 m.
- Each house near a pole gets one line in from it. About a third of the poles carry a transformer, and starlings sit in rows on a few wires.
- Streets built since 1975 have none (they already have slim metal lights), nor do downtown Main Street or the middle of campus.
- The poles follow the lights' rules for where there's room (`roomForPoles`, taken out of `streetLightPlaces`).
- The wires are plain lines that fade out by about 240 m, so they don't cover the whole town in hairlines.

## Consequences

- Which side the lines run down, and which poles carry what, is invented: no free map has them.
- Cars bump off the new poles in the driving game, as off the lights'.
