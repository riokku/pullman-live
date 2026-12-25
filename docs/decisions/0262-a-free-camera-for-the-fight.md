# 0262: A free camera for the fight, with the town on a backdrop

**Context.** After playing step one, Chris liked the combat but wanted to change the view easily, as in Fable or World of Warcraft, rather than one high, fixed angle. At eye level you can see past the 75 m the fight draws. Drawing the whole town took 7 to 10 million triangles a frame instead of 0.6 million, and ran at 10 to 19 frames a second on the test computer.

**Decision.**

- **The camera** (`src/invasion/fightCamera.ts`) starts low behind the hero. Turn and tilt it by holding the right mouse button, with Q and E, a finger on the right of the screen, or the right stick. Zoom with the wheel, a pinch, or LB. C, or pressing the right stick, swings it back behind the hero. It never turns by itself.
- **Right-click no longer dashes.** Shift and K do. Left click still swings towards the pointer.
- **Walls:** it moves closer when a building is in the way, and climbs when backed right up against one. Bunting in front of the hero turns see-through.
- **The backdrop** (`backdrop.ts`): everything past 75 m is painted once, all the way round, on four walls standing exactly where the fight stops drawing. It's painted when the fight starts, and again once the last of the town has loaded.
- **Arrows** at the edge of the screen point to lentils about to roll from out of view.

**Consequences.**

- The far town, clouds included, stands still during a fight, and doesn't shift quite as it should while you run. At that distance it doesn't show.
- Painting it takes up to about a second, so the first wave waits until it's done (12 seconds at most).
- Anything new that hangs or stands between the camera and the hero needs the same see-through treatment.
