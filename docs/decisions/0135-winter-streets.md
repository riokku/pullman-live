# 0135: Streets and sidewalks in winter

## Context

After the grass and ground got their winter look (decision 0134), Chris asked for the roads and
sidewalks to look better in winter. The streets didn't change at all: in winter, and even in
snow, they stayed the dark, clean asphalt of summer. Sidewalks, front walks and bulb-outs went a
flat 70 % of the way to white when it snowed, the same everywhere.

## Decision

- **Salted streets all winter.** There is a new season switch, `WINTER_UNIFORM` in
  `src/seasons.ts`, which is on all winter, snow or not. In winter the asphalt
  (`paintedAsphalt` in `src/roads.ts`) is paler and greyer, as streets are once salt dries on
  them. It has whiter streaks of salt along the lanes and sand and grit in the gutters. The road
  paint is a little dulled.
- **Ploughed streets in snow.** When it snows:
  - each lane has two bare, wet, dark tyre tracks;
  - trodden slush and snow lie between and around them;
  - the plough leaves a bank of fresh snow over each gutter, with a ragged edge;
  - some streets are ploughed better than others (a fixed coin toss per street);
  - where streets meet, the tracks and banks fade into churned slush. Each street strip now
    knows how far each point is from its nearer end (`roadEnd`, from `RibbonBuilder`). This
    also hides where crossing streets' strips overlap and poke through each other, which was
    invisible while every street was the same plain grey;
  - snow hides the road paint in patches.
- **Shovelled sidewalks.** One shared shader, `shovelledSnow(material, amount)` in
  `src/winterPaving.ts`, now does the snow on downtown and neighborhood sidewalks, front walks
  and steps, and bulb-out paving. It replaces their flat white:
  - stretches shovelled clear, where the paving shows damp and dark;
  - patches of trodden snow, and fresh snow where nobody has walked;
  - close up, crumbs of snow on the cleared paving and marks in the snow.
  `amount` is how much is snow-covered: 0.4 downtown and on bulb-outs, where the shops clear it,
  0.5 on front walks, and 0.6 on neighborhood sidewalks.
- Parking lots, driveways and planting beds keep their simple snow for now.

## Consequences

- Winter streets read as winter streets, even on a clear day, and snowy ones look driven on.
- The snow on sidewalks varies along the street instead of being one even white.
- All of it is a few extra lines in existing shaders. Drawing cost is otherwise unchanged.
