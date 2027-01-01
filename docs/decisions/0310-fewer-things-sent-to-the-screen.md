# 0310: Nothing sent to be drawn that can't be seen

**Context.** Decision 0305 cut how many triangles a phone draws. The number of separate things it's told to draw in each picture was still high (around 700 on a street), and that costs a phone as much. A third of them were blocks of fence posts, manhole covers, bins and the like that were too far off to show: each was still sent, as an empty shape.

**Decision.**

- `TownTiles` skips a block altogether when its far shape is `NO_SHAPE`.
- Front steps and their railings aren't drawn beyond 500 m, where they're a pixel or two high.
- On phones only, wild flowers, manhole covers, drains and road patches stop at 150 m from a block rather than 300 m, and bushes take their simple shape there. Computers are unchanged.

What a phone draws for one picture, in January (things, then triangles):

| View | Before | After |
| --- | --- | --- |
| A street in west Pullman | 716, 1,200,000 | 479, 1,046,000 |
| Downtown from above | 606, 1,337,000 | 430, 1,217,000 |
| Campus from above | 295, 942,000 | 240, 878,000 |
| The whole town | 590, 1,347,000 | 426, 1,228,000 |

Both columns were measured the same way. "Before" doesn't match 0305's "after", and why wasn't looked into, so the two tables shouldn't be compared.

**Consequences.**

- New small things that vanish far off should give `NO_SHAPE` as their far shape, not an empty one of their own, or they won't be skipped.
- This counts what is drawn, not seconds: it hasn't been timed on a real phone.
