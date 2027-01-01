# 0305: Small things drawn only where they show

**Context.** The town has gained a lot of small things lately. Counting what a phone draws for one picture showed that nearly half of it was small things all over town, most of them behind the camera or too far off to see: 1,773 garage doors, 316 bike racks, hydrants, fence posts, overhead wires and hedges. Trees and streets were already drawn a block at a time (decisions 0179 and 0227), but these were not.

**Decision.** `src/stillThings.ts` splits each kind into blocks of 500 m. Blocks out of view aren't drawn, and each kind stops being drawn once it's too far off to make out: wires at 240 m (they've already faded out there), bike racks and hydrants at 350 m, fence posts at 600 m, playground pieces at 900 m, stop signs and traffic lights at 1,200 m. Garage doors show from far away, so beyond 250 m they become two flat shapes instead. Hedges use the streets' way of doing it (decision 0227).

Triangles drawn for one picture on a phone, in January:

| View | Before | After |
| --- | --- | --- |
| A street in west Pullman | 1,521,000 | 916,000 |
| Downtown from above | 1,513,000 | 905,000 |
| Campus from above | 1,263,000 | 638,000 |
| The whole town | 1,302,000 | 702,000 |

**Consequences.**

- It's for things that never move or change one by one. The traffic lights' lamps change colour and bus stops can be tapped, so those stay as they were.
- New small things that repeat all over town should go through `StillThings` or `TownTiles`.
- This counts what is drawn, not seconds: it hasn't been timed on a real phone.
