# 0308: The Fourth of July

**Context.** Chris asked for town life that changes with the season. Pullman's own Fourth of July celebration is at Sunnyside Park, with live music, food and fireworks.

**Decision.** From 5 to 11 pm on 4 July, by Pullman's clock, families spread out on the park's lawn in front of a stage, with food stalls behind. Fireworks go up from 9:45 to 10:15. A **July 4th** button shows that evening on any day, and so does `?july4=on` in the address.

- **Source.** The place, hours, music, food and fireworks after dark are from the Chamber of Commerce's listing (<https://pullmanchamber.com/events/4th-of-july>) and the Daily Evergreen (<https://dailyevergreen.com/189261/life/pullman-to-celebrate-50th-annual-4th-of-july-at-sunnyside-park/>).
- **What's invented.** Where the stage, stalls and fireworks are, the band and the exact minutes. No real performer is shown, and the cups hold lemonade: alcohol isn't allowed in the park.
- **The button changes the time.** Fireworks need the dark, so it sets a clear summer evening and puts the time, season and weather back afterwards. It also flies to a low view from the south, because the map can't look up at the sky from close by.
- **How the fireworks are drawn.** `showAt` in `src/fireworks.ts` says which shells are up. The graphics card works out every spark, so the whole show is two draws.

**Consequences.**

- The same `src/crowd.ts` as the farmers' market draws everyone.
- Nothing is built until it's first needed. Phones get fewer people and half the sparks.
- There's no sound yet.
