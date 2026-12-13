# 0020: Trees sway in Pullman's real wind

## Context

The trees were painted in the storybook style (decision 0014) but stood perfectly still, even when the
map was showing rain or snow blowing through town. The map already reads the National Weather Service
observations from the Pullman–Moscow airport for the sky, rain, snow and fog (`src/weather.ts`), and
those observations include the wind speed and the direction it blows from.

## Decision

- `readObservations` also reads the wind: its speed in km/h and the direction it comes from, taken from
  the newest reading in the last two hours that has them. Calm means no direction.
- The weather previews (Clear, Cloudy, Rain, Snow, Fog) each have a wind too, all from the south-west,
  Pullman's usual wind: a light breeze when clear, stronger in rain, almost still in fog.
- `src/treeSway.ts` adds a small change to the trees' shaders, near and far shapes alike. Each corner
  of a tree moves downwind by an amount that grows with the square of its height above the tree's foot,
  so the roots stay put and the treetop moves most. Gusts roll across town in the direction the wind
  blows, and each tree also rocks a little in its own time. The sway grows with the wind up to 40 km/h
  and stops growing past about 50 km/h; a calm day keeps a faint breeze. Changes of wind ease in over a
  couple of seconds.
- When the device's "reduce motion" setting is on, the trees stand still.

## Consequences

- Tree shadows don't sway: the shadows are drawn without the change. The top of a tall tree moves well under a
  metre in ordinary wind, so the gap is hard to see.
- No extra data is downloaded; the wind comes with the observations the map already reads.
- The sway costs a few sums per corner in the shader, nothing on the main thread.
