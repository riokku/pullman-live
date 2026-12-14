# 0057: Climbing frames and see-saws in the playgrounds

## Context

Decision 0049 gave every playground the same storybook set: a play tower with a slide, a swing set and one to three spring riders. So all 30 playgrounds looked alike. Chris chose to "add a climbing frame, a see-saw and a spring rider, mixed so neighbouring playgrounds don't look the same."

## Decision

- **Two new pieces,** built in code with the painted light like the others:
  - a climbing frame: a cube of green posts, three by three, 1.8 m across and 1.5 m tall, with red bars across at three heights both ways and a red ball on each corner post;
  - a see-saw: a 3 m blue plank on a yellow pivot, tipped with one end resting on a dark bumper, with a seat and a handle at each end.
- **Mixed by size.** The tower and swings stay as before. The one to three smaller pieces a playground has room for (one for about every 250 m², as for the riders before) are now one of three mixes for that many:
  - one: a climbing frame, a see-saw or a spring rider;
  - two: climbing frame and rider, see-saw and rider, or climbing frame and see-saw;
  - three: one of each, or a climbing frame or a see-saw with two riders.
- **Different from the neighbours.** Each playground takes, at random, a mix no playground within 600 m already has, where there's one left. The mix has its own random numbers, so the towers, swings and riders' colours stay as they were.
- **Never fewer pieces.** A climbing frame or see-saw with no room where it would go becomes a spring rider instead, so every playground keeps as many pieces as before.

## Consequences

- The 50 spots that held spring riders now hold 9 climbing frames, 15 see-saws and 26 spring riders, and nearby playgrounds look different from each other.
- As before, the pieces are near where the real equipment stands, but not what it really looks like.
- In drive mode the car bumps off the new pieces too (decision 0054): the climbing frame is four overlapping circles across its square, and the see-saw three circles along its plank (`src/drive/playAndPoles.ts`, tested in `tests/playAndPoles.test.ts`).
- Tested in `tests/playgrounds.test.ts`: the new shapes fit the room they keep, each kind is used, and playgrounds near each other get different mixes where there's one to give.
