# 0315: Halloween

## Context

Chris asked for more town life by season. Summer and winter have their events, and fall had only the leaves, the harvest and game day.

## Decision

`src/halloween.ts` holds the rules and `src/halloweenPicture.ts` draws it:

- **From 15 October:** jack-o'-lanterns at about six in ten front doors all over town, with a candle that glows after dark. A third of yards have ghosts, headstones, a giant spider or a skeleton.
- **On the 31st, five to nine in the evening:** trick-or-treaters on the streets round Lark and Harrison on Military Hill. Children in eight costumes, one of them a lentil, ask at doors and walk the sidewalks with a grown-up. Householders answer on their steps.
- **☾ Halloween button:** half past six on the night, whatever the date. `?halloween=night`, `decorated` or `off` do the same in the address.

The people are the events' crowd (`crowd.ts`), which can now dress up: a costume is a shape made for someone one metre tall, scaled to whoever wears it.

## Consequences

- It's all made up. It isn't based on a real event, and no real house is shown as taking part: which doors have pumpkins is chance.
- Trick-or-treaters are on a few streets only, as each one costs a phone something to draw. Phones get about half as many.
- Decorations aren't solid, so a car drives through them.
- The row of event buttons is getting long. Another event should probably bring a single "What's on" menu with it.
