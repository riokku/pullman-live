# 0205: The newer buses' hills

## Context

Every bus wore the cougar design (0203). Chris then sent a photo of another real one: a newer white bus, number 25-323, with the Palouse painted along its sides.

## Decision

- **A second design** on the same bus shape (`src/transit/busHills.ts`): white, a dark band of windows, hills with wheat, pines, sunflowers and the town, a green hill climbing over the back window, orange round the headlamps, a navy shield on the front, and silver wheels. It's our own painting.
- **The right design on the right bus.** The live feed gives each bus's fleet number. Numbers starting `25-` get the hills; every other bus gets the cougar. This is a guess from one photo of each kind.
- **No logos.** The city's emblem and lettering, "Pullman Transit", the phone number, web address, slogan and fleet number in the photo are left out; more hills and sunflowers fill their place.
- When the live feed is down, buses are placed from the timetable, which has no fleet numbers, so all of them wear the cougar.

## Consequences

- If the feed's numbering changes, or an older bus is repainted, `designOf` in `busModel.ts` is the one place to change.
- A second shared picture, the same size as the first.
- The bus in the driving game stays plain crimson (0204).
- Tested in `tests/busModel.test.ts`.
