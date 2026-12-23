# 0202: Buses lit at night

## Context

After dark the cars, houses and street lamps glow, but the buses, the heart of the live map, were dark shapes. They didn't even catch the street lamps' light, because each bus joins the map after the lamps are set up.

## Decision

- **Windows, sign and lamps** carry how brightly they shine in a `glow` value at each corner (`src/transit/busModel.ts`), turned up as night falls by `lightAfterDark` in `src/transit/busLights.ts`. The windows are warm like the houses', brightest near the ceiling, and the driver's end is dimmer.
- **Riders** are flat shapes just outside the glass: faint by day, clear against the lit windows. They are the same on every bus and say nothing about how full a real bus is.
- **Lamps** have the cars' soft round glows (decision 0199), two warm in front and two red behind.
- **Street lamps** now shine on each bus as it joins the map (`onNewBus`).

## Consequences

- One more small draw per bus, for the glows.
- The tail lamps don't brighten when a bus slows down: the live feed doesn't say when it brakes.
- Tested in `tests/busModel.test.ts`: what shines, and that the glows sit on the lamps.
