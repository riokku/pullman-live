# 0034: People out together: chatting circles and frisbee pairs

## Context

The people out walking each walk alone, from one end of a path to the other (decision 0028). Chris asked for some folks in a group chatting or doing things together, and, since Pullman is a college town, for what they say to sound like students today.

## Decision

`src/gatherings.ts` holds the rules and `src/groupLife.ts` draws them, with the same storybook people as the walkers (`peopleKit.ts`):

- **Where:** about 44 little circles of 2 to 4 friends on the lawns and in the parks, on the grass within about 12 m of a path or street, and about 14 pairs throwing a frisbee across open grass and sports fields. They keep clear of buildings, roads and paths and at least 14 m from each other. Many spots are looked at and the busiest kept, so most are on campus and downtown. The spots are picked with a seeded random number, so they're the same on every visit.
- **When:** like the walkers, there are more by day and fewer at night, and the frisbees are only out by day. Each group fades in and out near the view.
- **Chatting:** the friends stand round in a circle. One talks, with their hands (a new arm pose, `gestureArms`, raises each arm from the shoulder), and the others turn part way towards them. After a few seconds someone else picks it up. Every so often they all laugh: a bounce, a lean back, hands up a little.
- **Frisbee:** a bright disc, a little bigger than a real one so it reads from the map, flies from one to the other in an arc that curves out and back. The catcher steps across to meet it and reaches up to catch it. They wind up and throw it back. About one throw in six goes wide and lands on the grass past the catcher, who walks over, bends to pick it up and walks back.
- **Overheard in drive mode:** drive past a group slower than about 18 mph, within about 20 m, and a speech bubble shows what whoever's talking is saying: 20 short conversations among students (finals, 8ams, the walk up to campus, Ferdinand's ice cream, game day, the Palouse wind and so on), passed round the circle a line at a time, and calls across the frisbee ("Nice catch!", "My bad 😭").
- **The car:** they jump clear of the car you drive, or get a cartoon bump, as the walkers do (decision 0033), and the groups' friends are counted with the walkers for the shouts and hellos.

## Consequences

- The town has people doing things together, not only passing through.
- About 160 more people are drawn near the view, in one mesh per look, and the frisbees in one more.
- The conversations are in `GROUP_TALK` and the calls in `FRISBEE_CALLS` (`drive/chatter.ts`): add or change lines there. The rules are checked by `tests/gatherings.test.ts`.
