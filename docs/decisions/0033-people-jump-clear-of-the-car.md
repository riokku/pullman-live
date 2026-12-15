# 0033: People jump clear of the car, or get a cartoon bump

## Context

In drive mode the car drove straight through the people out walking: they kept walking as if it weren't there, and only shouted in a speech bubble when it whizzed past. Chris asked for the town to feel smooth and alive, and picked what should happen when the car comes at someone: they jump clear if they have time, and if it comes too fast they get a cartoon bump, then get back up.

## Decision

`src/drive/dodge.ts` holds the rules, and `ambient.ts` moves the people by them:

- **Seeing it coming:** each person watches the car you drive. If it is coming at them, within about 10 m ahead and in a strip about 1.7 m either side of its middle, and will reach them in more than about half a second, they **jump clear**: a little hop sideways out of its path, to the side they're already on, then they turn to face you and stamp their feet, and walk back to their path.
- **Too fast:** if the car is already on them at more than about 11 km/h (3 m/s), they get a **cartoon bump**: thrown back along the car's way with a little arc, they tip over flat and lie there for a moment, get up, stamp at you and walk on. Anything slower only nudges them, and they step aside.
- **What you hear and see:** a jump clear gets a shout in a speech bubble now and then ("Whoa! I'm walking here!"); a bump gets a soft thump, a little shake of the camera, a rumble on a controller and a dizzy bubble ("Oof! I'm okay!").
- **Nobody is hurt:** the car drives on, and the person always gets up.

The made-up traffic doesn't use these rules: only the car you drive can make people jump. People who are dodging don't see the car again until they've settled, so they aren't bumped twice in a row.

## Consequences

- People react to the car, so driving downtown feels more alive.
- The timings and distances live in `dodge.ts`, checked by `tests/dodge.test.ts`; change them there.
- The poses are made by moving and tipping the whole person, so they work for every look without new animation.
- Later, Chris asked for the bump to be more exaggerated: people are now flung up to about 14 m away and 4.5 m high (more the faster the car is going), turn a full backflip in the air, bounce as they land and sway about dizzily after getting up. A backflip is a whole turn, so it ends looking just as it began, and the people in groups get the same bump.
