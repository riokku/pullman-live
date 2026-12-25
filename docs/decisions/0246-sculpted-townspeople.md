# 0246: Sculpted townspeople

**Context.** The people out walking (decisions 0028 and 0191) were 36 looks put together in code from simple rounded pieces. Chris found them boxy and wanted more polished characters who reflect Pullman: students, nerds, LGBTQ+ people, older people and blue-collar workers, all genders, with different heights and clothes, and no athletes.

**Decision.** Twenty-four people, and a driver for the car you're in, are sculpted ahead of time and downloaded as one file.

- `tools/people/` describes each person as smooth volumes (a body everyone shares, then their own hair, clothes and belongings), turns them into a surface and writes `public/models/people/people.glb` (about 1.4 MB). `node tools/people/make.mjs` rebuilds it; `tools/people/look.html`, on the development server, shows everyone side by side.
- Each person has three shapes: about 5,900 triangles within 14 m of the camera, 1,500 within 55 m and 340 beyond. Whatever clothes hide is left out.
- About half have a top each walker wears in their own colour, so few people look like twins.
- They still walk, talk and wave in the graphics card. Each corner now says how much it goes with a leg or an arm, so knees and elbows bend softly and skirts and aprons swing.
- The driver, passengers and people at bus stops are the same people. A sitting person is folded from the standing one.
- Until the file arrives (or if it can't) people are plain figures, so nothing waits for it for long.

**Consequences.**

- Changing or adding someone means editing `tools/people/folk.mjs` and running the tool (under a minute a person), not changing the map's code.
- The town downloads 1.4 MB more, after the map itself is showing.
- `meshoptimizer` is a new tool for building only; visitors don't download it.
- `peopleShapes.ts` is gone. This replaces decisions 0028 and 0191, except for their walk and their near and far drawing, which carry on.
