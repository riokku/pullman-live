# 0311: The Lentil Festival at Reaney Park

## Context

Chris asked for town life by season. Few things are more Pullman than the National Lentil Festival, held in Reaney Park each August, and the park's real 1915 bandstand is already on the map with nobody on it.

## Decision

- **The festival** is on by itself on the third Saturday of August, noon to 10 pm, or whenever **🟡 Lentil Fest** is pressed, which also sets a clear summer afternoon and puts the real day back afterwards. That Saturday matches the last few years' festivals (19 August 2023, 17 August 2024 and 16 August 2025); the hours are those reported for 2024.
- **What's there:** a great steel vat of free lentil chili with a line for it, five food stalls, somebody dressed as a lentil, and a band on the bandstand with families on blankets round it.
- **Concerts:** the same band and blankets come out on their own on Wednesdays from 6 to 8 pm, 5 July to 15 August, as Pullman's Concerts in the Park have done.
- The rules are in `src/lentilFest.ts` and the drawing in `src/lentilFestPicture.ts`. People are the same `Crowd` as the market's (decision 0307) and blankets, chairs and counters are the Fourth of July's (decision 0308).
- `?reaney=festival`, `?reaney=concert` and `?reaney=off` in the address try each on any day.

## Consequences

- The dates follow past years, not a published calendar. If the festival moves, `inThePark` is the one place to change.
- Where things stand in the park, what the stalls sell, the concerts' finish time and the lentil costume are made up. The costume isn't the festival's own mascot.
- July 4th and the festival each set the clock, so pressing one ends the other.
