# 0269: A spell for each hero

## Context

Chris asked for a little magic for each hero, saw mock-ups of six spells, and chose the flying kitchen and the amber waves, each ready again after about 20 seconds.

## Decision

- **Flying kitchen (the Cook):** a glowing circle opens on the street, six giant utensils rise out of it and circle, then swoop off one by one, each to the nearest enemy nobody's gone to yet, up to 14 m away. With fewer than six enemies the rest circle for a few seconds in case more turn up.
- **Amber waves (the Farmer):** a slam, and ripe wheat bursts up in a widening strip 12.5 m long, throwing everyone in it into the air. It turns to where it catches the most, near where you point.
- **T** on a keyboard, the left bumper on a controller, and a violet button on phones. The camera's zoom steps move from the left bumper to pressing in the left stick.
- Ready again 20 seconds after it's cast, with the seconds counted down on its badge and a chime at the end. The countdown carries on if you're knocked down, so sitting down is never a way to get it back sooner.
- Nothing can hurt a hero while they cast, and once it has begun the spell carries on by itself, so a dash out of it wastes nothing.
- The light on the town dims to a blue dusk for a moment, by turning down the town's own lights, so the magic glows without a filter over the whole screen, which is slow on phones.
- Phones get fewer stalks and sparks. Both spells are got ready when the fight starts, so the first doesn't hold a frame up.
- The numbers are at the top of `src/invasion/heroes.ts` (`KITCHEN`, `WHEAT`); the pictures are `kitchenPicture.ts`, `wheatPicture.ts`, `sparks.ts` and `dusk.ts` in the same folder.

## Consequences

- Both do as much harm as a third swing, to many at once, so waves are easier. If they turn out too easy, wave three is the place to add enemies.
- The other mock-ups (dragon, soufflé, storm, harvest moon) weren't built.
