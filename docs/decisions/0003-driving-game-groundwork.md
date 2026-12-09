# 0003: Driving game groundwork

## Context

Chris wants an arcade driving game inside our 3D Pullman, in the spirit of the "pick up a passenger, race them across town" games. It has to be our own game, in that genre: its own name, characters, look and sound, with nothing taken from any existing game. The map already has the town, real streets from OpenStreetMap, ground heights, buildings, traffic and live buses, so the game can reuse all of it instead of building a separate world.

## Decision

- Drive mode runs in the same page and the same Three.js scene as the map. While you drive, the map controls are switched off and a chase camera follows the car. When you stop, the map takes over again, looking at the car.
- The car uses simple arcade rules (`src/drive/car.ts`): accelerate, brake, then reverse, steering that only works while moving, and a lower top speed off the road. No physics engine: the rules are a few lines, are easy to tune for fun, and are tested.
- `src/drive/roads.ts` files the drivable OpenStreetMap streets (not footpaths) in a grid, so "am I on the road?", "where's the nearest street?" and "how high is this bridge deck?" are quick to answer every frame.
- At first drive mode was reached only through the `#drive` link, with no button, until it was fun. Once it had passengers, a clock, sound and a best score, Chris chose to add a **🚗 Drive** button to the map's row of buttons, next to "Take a tour". It starts drive mode directly, without changing the address, so it adds no step to Back; the `#drive` link still works. Keyboard (W A S D or arrows) and on-screen pedals on touch screens.

## Consequences

- No new libraries, and nothing extra loads for people who only use the map, apart from the small drive code.
- Collisions are simple too (`src/drive/obstacles.ts`): building outlines from the map data, and the made-up traffic and buses as rows of circles. The car is two circles, front and back. A hit moves it back out to just touching, then a glancing blow slides it along and a head-on one bounces it back a little. It never gets stuck, and while you're on the pedals it can turn itself away from a wall.
- Passengers (`src/drive/passengers.ts`, `places.ts`): three people wait at real places (the map's shops and named buildings, moved to the nearest street with room to pull up) 120–800 m from the car, under tall yellow beams. Pull up slowly (under about 13 mph, within 10 m) to pick one up; they ask for another real place 350–1,600 m away, shown with a green beam, and an arrow over the car points the way. Cannabis and tobacco shops are left out.
- Clock and fares (`src/drive/round.ts`): the clock starts at 2:00 when the first passenger gets in, so you can learn the controls first. Each drop-off pays a fare ($3 plus $1 per 100 m, as the crow flies) and adds a trip's "steady time" to the clock (10 s plus the straight-line distance ×1.35 at 12 m/s). Beat the steady time and they tip: nothing at the steady time, rising to as much as the fare at half of it. The clock turns red under 15 s. When it runs out, the passengers go and the panel shows the total, with a Drive again button; you can keep driving around. These numbers are first guesses, kept at the top of `round.ts` so they're easy to tune after play-testing.
- Sound (`src/drive/sound.ts`), as Chris chose: made in the browser, with no sound files to download or credit, and on by default with a 🔊 mute button (and the M key). Muting is remembered on that device only. A soft, toy-like engine hums higher and louder with speed and revs a little with the pedal. There's a thud for bumps (louder for harder ones, at most four a second), two rising notes for a pick-up, a run of notes and a "ding" for a drop-off, quiet ticks for the last five seconds and three falling notes when time's up. Browsers only play sound after a tap or key press, so the first press wakes it.
- Best score (`src/drive/best.ts`), as Chris chose next: the round that earned the most money (more passengers breaks a tie) is kept on that device only, never sent anywhere. "Time's up" says "🏆 New best!" (with a rising fanfare in place of the usual falling notes) or shows the best to beat, and each new round opens with "🏆 Your best: $X, N passengers" for a few seconds. A round that earned nothing never counts.
- Passengers in a hurry: about one waiting passenger in four is in a hurry, under an orange beam (the arrow turns orange when it points at one). Once they are in, the panel counts down their own time limit, 80% of the trip's steady time. Get them there in time and they pay a rush bonus equal to the fare, on top of the fare and any tip. If you are late they still pay the fare, so it is only ever a bonus, never a penalty. Place names lose any stray dash at the end ("Chinook Village -").
- Chase camera and buildings: the camera looks from just over the car's roof towards its spot behind the car. If a building (taller than that line of sight, counting room for a roof) is in the way, it pulls in to just this side of it, at once, then eases back out once the view is clear. So it never ends up inside a building. It doesn't avoid trees, which are small.
- Smashing through things (`src/drive/smashables.ts`, `scenery.ts`), after Chris asked for collisions that let you break through fences and small trees:
  - **Trees** (the map's made-up trees, planted from a fixed seed): small ones (broadleaf under 10.5 m, conifers under 13 m) go over when hit at about 11 mph or faster. They fall off to the side they were hit on, so you see them go and they don't block the view, and the car loses about a quarter of its speed. Slower than that, or any bigger tree, and the car bumps off the trunk like a wall and the tree sways.
  - **Garden fences:** OpenStreetMap doesn't list Pullman's fences, so drive mode puts white picket fences along some house fronts on residential streets (about two in five garden-length stretches, a pavement's width back from the road, only with a house behind, with gaps for driveways). The same seed gives the same fences every time. They only show while driving, not on the map. They break at any speed, flying off and landing flat, and barely slow the car.
  - Each smash has a woody crunch (a crack, rustle and thump for a tree; a clatter for a fence) and a little camera shake. Knocked-over things quietly stand back up once you've been gone 25 s and are 140 m away, and everything is put back when you stop driving.
  - Smashing doesn't cost or earn anything: it's just for fun. Whether it should is a question for Chris after play-testing.
  - The chase camera now only swings round to the front when you're actually reversing (holding brake), not when the car bounces back off something.
- Later: a car model made in Blender (needs an art session on Chris's computer).

## Chris's choices (9 December 2026)

- **Name:** decide later. It's "Drive mode" until then.
- **Way in:** only the hidden `#drive` link at first; later a 🚗 Drive button on the map.
- **Passengers:** wait at real Pullman places (shops, campus buildings, landmarks) and ask to go to other real places by name.
- **Scoring:** a countdown clock that gains time with each drop-off, and faster deliveries pay bigger fares. The round ends when the clock runs out.
- **Crashes:** the car bumps off buildings and traffic and loses speed. No damage, and it never gets stuck.
- **Phones:** keep the four on-screen buttons (◀ ▶ Brake Go).
