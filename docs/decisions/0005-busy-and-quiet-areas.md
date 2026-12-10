# 0005: Busy and quiet parts of town

## Context

The made-up cars and people were spread evenly over every street and path. A quiet street on the edge of town had as much traffic as Main Street, and more than campus. Chris asked for a few fewer cars and people overall, busy where it makes sense and quieter where it's quiet.

## Decision

- `src/busyness.ts` works out how busy each spot is from the map. Each shop, café, bar or other place pulls people in (1), and so do the busier kinds of building: campus buildings, shops, offices, dorms, the stadium, the hospital, schools and hotels (0.4 to 0.6 each), apartments a little (0.12) and car parks (0.3). Houses pull nothing. Each pull fades to nothing 200 m away. Adding them up gives 0 (nothing nearby) to nearly 1 (downtown).
- Around the view, the number of cars and people shown depends on how busy its streets (or paths) are on average: 35% of the usual number on the quietest, all of them where the average is 0.4 or more.
- Newcomers are placed on busier streets more often, and at each corner cars and people more often turn towards busier streets. Even the quietest street is 12% as likely as the busiest, so it isn't empty.
- Cars prefer main roads two to one.
- When there are more around than wanted (the view moved to a quieter area), those away from the middle of the view leave at a quiet corner. Anyone who wanders out of the view's area leaves too, and comes back where they're needed.
- Fewer overall: 180 cars and 190 people on a computer (from 200 and 220), 80 of each on a phone (from 90).

## Consequences

Counted within 250 m at 1 pm, before → after:

| Spot | Cars | People |
| --- | --- | --- |
| Downtown | 56 → 62 | 113 → 113 |
| Campus (by the CUB) | 4 → 2 | 72 → 69 |
| Bishop Blvd shops | 43 → 39 | 106 → 86 |
| Quiet streets west of town | 71 → 20 | 140 → 43 |

- Campus has few streets for cars, so it stays quiet for traffic but busy with people.
- Busyness is a guess from the kinds of building and place, not from real counts of traffic or people.
- Time of day still sets how many are out overall, as before.
