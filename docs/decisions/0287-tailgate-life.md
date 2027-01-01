# 0287: What goes on at a tailgate

## Context

Game day's first tailgates were people standing round a table. Chris asked for lots of detail: people in WSU gear, some playing catch, others drinking.

## Decision

- **Three kinds of tailgate** (a grill, camp chairs, a dance), in turn, so neighbours differ. Who does what, and how they hold themselves, is worked out in `src/tailgateLife.ts`, apart from the drawing.
- **The town's own people, with new joints.** The people models could only swing straight arms. `bendJoints` adds elbows and sitting, worked out by the graphics card, so no model had to be remade.
- **Gear is crimson, gray and cream, with plain lettering** (COUGS, PULLMAN, numbers). No WSU logo at first; decision 0289 adds the real one.
- **Catch reuses the frisbee players** (`groupLife.ts`) with a football. They fetch bad throws, call out to each other and jump clear of your car, as frisbee players do.
- **Games only go on open ground:** clear of streets, trees, parked cars and buildings.

## Consequences

- People move within about 130 metres of the view and hold still further away, to keep phones quick.
- The gear is fitted by measuring each person, so new townspeople get it too. Someone with something over their shirt front may need leaving out, as the dungarees are.
- Catch and cornhole block a few parking lanes on game day.
