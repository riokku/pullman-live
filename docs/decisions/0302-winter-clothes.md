# 0302: People wrap up for the cold

**Context.** The townspeople (decision 0246) wore the same things all year, so people strolled through the snow in T-shirts, dungarees and summer dresses. That made winter feel like a coat of white paint instead of a season.

**Decision.** Everyone who walks about town has a second, winter version of themselves, sculpted by the same tool.

- `tools/people/winter.mjs` says what each of them puts on: a down or wool coat, a knitted hat or earmuffs, a scarf, mittens, snow boots. Their face, hair, build and way of walking stay the same, so you still know them. Hair (and any other hat) is pressed flat under a knitted hat.
- `node tools/people/make.mjs --winter` writes `public/models/people/winter.glb`. It's a second file, about as big as the first, and is only downloaded when it's cold.
- It's cold all winter, and whenever there's snow on the ground. `outdoors()` in `src/peopleKit.ts` is the townspeople dressed for it: those out walking, friends chatting or playing frisbee, and people waiting for your bus or taxi change where they stand.
- Coats take each walker's own colour, as their tops do.
- Hats and scarves have no team logo: the Cougar head is only for game day gear (see CLAUDE.md). Game day's crowds keep their own clothes.
- The one who wears shorts all year gets a hat and keeps the shorts. You see it on every snowy campus.

**Consequences.**

- Winter visitors download about 1.4 MB more, after the map is showing. Nothing more is drawn: each person has as many triangles as before.
- Anyone new in `cast.mjs` needs a line in `winter.mjs` too; a test checks that nobody is left out.
- People inside your car keep their indoor clothes.
