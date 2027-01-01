# 0312: Something on the driveways

## Context

Chris asked for small details so nothing feels bland. The town has thousands of driveways, many traced from aerial photos, and not one had a car on it: whole neighbourhoods looked as if everyone had moved away.

## Decision

`src/drivewayLife.ts` decides what's on each driveway, the same on every visit:

- **Cars** on a bit over half of them (nose to the house, mostly), a second one on some long or wide driveways. Where a mapped path, tree, post or building is in the way there's none, and they stop short of the sidewalk. They're drawn with the parking lots' cars (decision 0208) and are solid to drive into.
- **A fishing boat on a trailer** on some of the empty ones, **chalk drawings** in spring and summer, **basketball hoops** beside some, and **a shovel in a heap of snow** when it's snowy. These are drawn with the yards' things (decision 0296). Driving into them sends them flying, except the chalk.

Driveway cars aren't drawn beyond 1,000 m, or 350 m on phones, where there are also half as many.

## Consequences

- It's all made up: no real household's car or belongings are shown, and nothing was copied from the photos.
- About 2,850 more cars on a computer. The town from high up keeps its bare driveways, where a car would be a dot.
