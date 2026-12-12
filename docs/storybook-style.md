# Storybook style guide

How every new or remade model for Pullman Live should look, from December 2026 on (decision 0010). The goal is an illustrated storybook version of the real Pullman: the real streets, hills and buildings, drawn as if painted for a fairy-tale book. The style is our own. Don't copy art, characters or places from any game or film.

## The feel

- **Warm and welcoming.** Golden light, rich colour, nothing harsh or grey. A town you'd want to walk around.
- **Recognisable first.** A landmark must still look like itself from the street: the same outline, the same number of floors, its real colours and its real sign words. The storybook part is how it's drawn, not what's there.
- **Big, simple, readable shapes.** Each model should read clearly at normal map zoom. Detail goes where people look: doors, signs, windows, roof edges.

## Shapes

- **Push the proportions.**
  - Doors, windows, signs, chimneys and roof overhangs are about 10–25% bigger than real.
  - Trims, sills and cornices are chunky.
- **A little hand-made wonkiness.**
  - Roof ridges sag slightly, chimneys and posts lean a degree or two, and window frames aren't all perfectly square.
  - Keep it subtle: a building should look loved and lived-in, not broken.
- **Soft edges.** Bevel or chamfer the big edges (roof eaves, wall corners, trim), so light catches them like a painted highlight.
- **Trees** have full, rounded, clumpy crowns with clear masses of leaves, and trunks that thicken and flare at the base.
- **People** are stocky, with:
  - heads about 1/5 of their height (real people are about 1/7.5);
  - big hands and feet;
  - broad shoulders;
  - clear, simple silhouettes;
  - clothing that is one bold colour shape each (top, trousers, hat).
- **Cars and buses** are a little rounder and shorter, with big wheels and chunky bumpers, like toys. The bus keeps its route colour and stays clearly a city bus.

## Surfaces: hand-painted

- **Paint, don't photograph.** Never use photo textures. Each family of models shares one small painted texture.
  - Each surface type has its own patch of that texture: brick, siding, shingle, stone, wood, glass and metal.
  - Painted textures are the next step (decision 0010, step 3). Until the first textured landmark has been approved, models keep flat colours and follow everything else here.
- **Paint the light into the texture.**
  - Tops and upper edges are lighter and warmer.
  - Bottoms and inner corners are darker and cooler (blue-violet, never black).
  - Each texture's light matches the map's sun from the south-west.
- **Visible brushwork.** Loose, broad strokes that follow the surface: along boards and shingles, across brick courses. No tiny noise, which shimmers on phones.
- **Edges catch light.** Paint a thin light line along trims and roof edges.
- **No black outlines.**

## Colour

| Part | Colours |
| --- | --- |
| Light | Golden sun; shade filled with cool sky blue |
| Walls | Warm creams, honey, brick red, soft sage, dusty blue |
| Roofs | Terracotta, slate blue, moss green, warm brown; flat commercial roofs in warm light grey |
| Wood | Warm honey to chestnut |
| Glass | Deep teal-blue by day, glowing amber at night |
| Accents | One bold accent per building (a door, an awning, a sign) |

- Keep a chain's real brand colours, as before. They should look painted, not printed.
- Real sign words stay legible. Don't copy logos.

## Movement

- **Walkers** bob as they walk, with a little bounce and sway, and turn their heads now and then.
- **Cars** sit on soft suspension: they squat when pulling away, dip when braking and lean in turns.
- **Trees** sway gently in the wind.
- Movement is gentle and cheerful, never jittery. It respects "reduce motion" settings.

## Budgets (unchanged)

- About 5,000 triangles at most for a landmark, and 250 for a walker.
- One shared painted texture per family: 1024 × 1024 at most, compressed.
- Origin at ground level at the outline's centre, 1 unit = 1 m.
- Every file gets its `assets/LICENSES.csv` row.
