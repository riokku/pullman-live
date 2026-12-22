# 0174: Chimney smoke

## Context

The painted harbour village Chris shared as the look to aim for has smoke curling from its chimneys. About 2,500 of Pullman's storybook houses already have a brick chimney (`houseKit.ts`), but nothing ever came out of them, and the neighbourhoods looked still, most of all under snow.

## Decision

- **Only in the cold months.** With snow on the ground nine chimneys in ten can smoke, in winter without snow three in four, fewer in fall and spring, and none in summer. A little over half of those smoke in the middle of the day and overnight; all of them do from 6 to 10 am and from 4 pm to midnight, when people are home.
- **It blows with the real wind.** The smoke bends the way Pullman's weather says the wind is blowing, further in a stronger wind, as the trees do. When the weather isn't known, the wind is from the south-west.
- **Painted, not realistic.** Each column is 16 soft, lumpy puffs, pale on top and cool underneath, that swell and thin out as they rise about 12 m. At night they are blue-grey, a little warm at the chimney's mouth.
- **Moved by the graphics card.** All the puffs are one set of points in `src/chimneySmoke.ts`, so the town's smoke is one draw call and nothing is worked out per puff each frame. It isn't drawn from more than 1.5 km away.

## Consequences

- Which houses have a chimney is still made up (seeded, so everyone sees the same ones), and so is which of them smoke. It says nothing about the real houses.
- The smoke casts no shadow and lamplight doesn't catch it.
- With the device's "reduce motion" setting on, the smoke hangs still.
- Tested in `tests/chimneySmoke.test.ts`: how much smoke by season and hour, the way it blows, and that it rises from the chimneys' tops.
