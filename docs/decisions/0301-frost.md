# 0301: Frost

## Context

The map shows Pullman's real temperature, but a clear winter's day at 15°F looked just like one at 45°F.

## Decision

- When the weather station reads below freezing, frost whitens the grass, the fields and the roofs (`src/frost.ts`). It starts at 32°F and is at its thickest at 23°F, lies thicker in some places than others, and glitters right by the camera.
- There's none in the rain, none under snow, which covers it, and none when the temperature isn't known.
- **Frost** joins the weather previews, so it can be seen any day: a clear, still, freezing morning with a little mist.
- It's paint, in the shaders of things already drawn.

## Consequences

- It follows the temperature alone. Real frost also needs damp, still air, and melts in the sun, so some days the map will have frost and the real lawns won't.
- Trees, streets and cars don't frost.
