# 0360: Building models are downloaded 40 at a time, and asked for again

**Context.** Each hand-made building is its own file, and there are now more than 600. The map asked for all of them at once. Browsers can refuse some when that many are wanted together, and one failure lost every model. Their plain blocks are left out as the town is built, so nothing stood in those places.

**Decision.** `src/landmarkFiles.ts` keeps 40 downloads going at a time. One that fails is asked for again after half a second, then after another second and a half. If it still can't be had, only that building is missing. After 20 are lost the connection is taken to be gone, and it stops asking, so the rest of the town isn't kept waiting.

**Consequences.** On the live site, a fifth of the models (121 files, 8.8 MB) took 11 to 16 seconds 40 at a time and 11 to 18 seconds all at once, so taking turns costs nothing noticeable. The models come to about 46 MB in all on a first visit; fewer, larger files or leaving far-off ones until later would be the next step if that becomes slow.
