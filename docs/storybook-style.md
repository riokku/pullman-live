# Storybook style guide

How every new or remade model for Pullman Live should look, from December 2026 on (decision 0010). **The reference is the Audian Theater, version 2**, which Chris approved for everything on 12 December 2026 (screenshots in `docs/screenshots/painted-audian/`). When in doubt, match it. The goal is an illustrated storybook version of the real Pullman: the real streets, hills and buildings, drawn as if painted for a fairy-tale book. The style is our own. Don't copy art, characters or places from any game or film.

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
- **Lean in hard, as the theater does:**
  - walls taper and lean a little, and puff out gently between corners above the shopfronts (never across the shop windows, which must stay straight);
  - the parapet top sags between corners and flat roofs dome up like a cushion;
  - one chunky, stepped cornice;
  - roof clutter: a leaning chimney, air-conditioning boxes, vents, skylights;
  - an invented flourish is fine if it suits the building (the theater's rounded crown), as long as the real building still reads first;
  - signs get bigger, slightly tipsy letters; a marquee gets a ring of bulbs.
- **Trees** have full, rounded, clumpy crowns with clear masses of leaves, and trunks that thicken and flare at the base.
- **People** are stocky, with:
  - heads about 1/5 of their height (real people are about 1/7.5);
  - big hands and feet;
  - broad shoulders;
  - clear, simple silhouettes;
  - clothing that is one bold colour shape each (top, trousers, hat).
- **Cars and buses** are a little rounder and shorter, with big wheels and chunky bumpers, like toys. The bus keeps its route colour and stays clearly a city bus.

## Polish: clean line work

Chris's rule for version 2 was "no overlapping shapes". Every model is checked for these before it is called done:

- **Line up with the building's own walls.** Real buildings sit a few degrees off north. Place trim, signs and roof parts along the walls' real direction, not the map's axes.
- **Attached parts stay solid.** Signs, letters, crowns, chimneys and roof boxes move with the wall they sit on, but are never bent themselves.
- **Nothing cuts in or floats.** Letters rest on top of their sign, roof boxes sit upright and slightly sunk into the roof, and where two pieces meet there is a pier, cap or ledge to finish the join.
- **One clean ledge, not a stack.** Remove old trim bands that the new cornice replaces.
- **Small words and patterns are shapes, not paint.** A letter board gets real little tiles; a painted texture at 1024 smudges them.
- **Weathering where it belongs.** Cracks on brick only, never on stone trim; ivy has ragged edges; rain streaks run down from ledges.

## Surfaces: hand-painted

- **Paint, don't photograph.** Never use photo textures. Each family of models shares one small painted texture.
  - Each surface type has its own patch of that texture: brick, siding, shingle, stone, wood, glass and metal.
  - Painted textures are approved (decision 0010, step 3). The Audian Theater has its own picture as the showpiece; everything else is painted with the town's one shared painted sheet (decision 0011).
  - A surface picks a tile of the sheet with its material name, ending in `_paint_<tile>` (for example `_paint_brick`), and repeats it. The painted light (warm tops, cool shade, damp at the base) goes in the model's vertex colours.
  - Houses aren't modelled: `src/houseKit.ts` builds them from their outlines with the `siding`, `shingle`, `trim`, `glass`, `wood`, `stone` and `brick` tiles and the same painted light (decision 0012).
  - `docs/painting/brick_hall.py` does all of this for a brick building. The first WSU halls (Bryan, Thompson, Stevens, College and Van Doren) are the reference for brick buildings (Bryan has since been rebuilt to its true shape, decision 0087); the second five (Elmina White Honors, McCroskey, Community/Duncan Dunn, Wilmer-Davis and Morrill) follow them, and so do the other WSU brick buildings painted in batches 3 to 16. Tan or buff brick, such as Albrook, keeps its own colour instead of the shared brick red.
- **Lived-in.** Ivy climbs a wall or two in leafy clumps (never over windows), and some windows stay dark at night (darker teal glass).
- **Lights.** Bulbs and lanterns use a material whose name ends in `_lamp`: a plain colour by day that glows warm at night. Glass stays teal so it glows at night too.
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
- Real sign words stay legible. Don't copy logos. Martin Stadium and Beasley Coliseum are the exceptions, for now: Martin Stadium's field and boards and Beasley's roof carry WSU's own Cougar head and colours from brand.wsu.edu (see `docs/decisions/0081-martin-stadium-remade.md` and `docs/decisions/0082-beasley-coliseum-remade.md`).

## Movement

- **Walkers** bob as they walk, with a little bounce and sway, and turn their heads now and then.
- **Cars** sit on soft suspension: they squat when pulling away, dip when braking and lean in turns.
- **Trees** sway gently in the wind.
- Movement is gentle and cheerful, never jittery. It respects "reduce motion" settings.

## Budgets

- About 5,000 triangles at most for a landmark, and 250 for a walker. The Audian Theater is the one exception (about 10,200 triangles and its own picture), as the showpiece that set the style. Martin Stadium (about 4,000 triangles) also has its own picture, for its painted field and boards, and so does Beasley Coliseum (about 820), for its painted roof and sign. The Football Operations Building (about 1,600) has a small strip of its own, just for the Cougar head on its brick tower. Bohler Gym (about 4,700), Hollingbery Field House (about 2,700), the Compton Union Building (about 2,400), Bryan Hall (about 4,300, with its clock tower), Holland Library (about 2,400), Murrow Hall (about 3,500), Thompson Hall (about 2,500), Stevens Hall (about 1,600), Troy Hall (about 2,200), the Kimbrough Music Building (about 1,800), Schweitzer Engineering Hall (about 2,300), the PACCAR Environmental Technology Building (about 2,500), The Spark (about 2,200), the Elson S. Floyd Cultural Center (about 3,600), Terrell Library (about 4,200), Smith Gym (about 3,400), the Jordan Schnitzer Museum of Art (about 1,800), the Brelsford WSU Visitor Center (about 600), Elmina White Honors Hall (about 5,000), Northside Residence Hall (about 3,200), Hulbert Hall (about 2,000), Cleveland Hall (about 1,600), Goertzen Hall (about 1,600), Heald Hall (about 2,300), the three Stephenson towers (about 3,700 to 3,900 each), Orton Hall (about 2,900), WSU Health & Wellness Services (about 3,100), the Fine Arts Center (about 3,800), the Plant Biosciences Building (about 2,500), Daggy Hall (about 3,800), the Pullman Depot Heritage Center (about 1,300) and the Veterinary Teaching Hospital (about 3,000), remade to their true shape, use only the shared sheet. The biggest halls, with 200 or more windows (Community/Duncan Dunn, Wilmer-Davis), are about 5,600 to 5,900 even with the coarser grid; the frames and sills are most of it. Fulmer and the Veterinary Teaching Hospital are about 5,700 to 6,200 for the same reason. Regents Hall, McCoy Hall and the Allen Center (300 to 400 windows each) are about 5,450 to 5,850 with a 24 by 12 metre grid.
- About 5,000 triangles at most for a landmark, and 250 for a walker. The Audian Theater is the one exception (about 10,200 triangles and its own picture), as the showpiece that set the style. Martin Stadium (about 4,000 triangles) also has its own picture, for its painted field and boards, and so does Beasley Coliseum (about 820), for its painted roof and sign. The Football Operations Building (about 1,600) has a small strip of its own, just for the Cougar head on its brick tower. Bohler Gym (about 4,700), Hollingbery Field House (about 2,700), the Compton Union Building (about 2,400), Bryan Hall (about 4,300, with its clock tower), Holland Library (about 2,400), Murrow Hall (about 3,500), Thompson Hall (about 2,500), Stevens Hall (about 1,600), Troy Hall (about 2,200), the Kimbrough Music Building (about 1,800), Schweitzer Engineering Hall (about 2,300), the PACCAR Environmental Technology Building (about 2,500), The Spark (about 2,200), the Elson S. Floyd Cultural Center (about 3,600), Terrell Library (about 4,200), Smith Gym (about 3,400), the Jordan Schnitzer Museum of Art (about 1,800), the Brelsford WSU Visitor Center (about 600), Elmina White Honors Hall (about 5,000), Northside Residence Hall (about 3,200), Hulbert Hall (about 2,000), Cleveland Hall (about 1,600), Goertzen Hall (about 1,600), Heald Hall (about 2,300), the three Stephenson towers (about 3,700 to 3,900 each), Orton Hall (about 2,900), WSU Health & Wellness Services (about 3,100), the Fine Arts Center (about 3,800), the Plant Biosciences Building (about 2,500) and Wilson-Short Hall (about 3,800), remade to their true shape, use only the shared sheet. The biggest halls, with 200 or more windows (Community/Duncan Dunn, Wilmer-Davis), are about 5,600 to 5,900 even with the coarser grid; the frames and sills are most of it. Fulmer and the Veterinary Teaching Hospital are about 5,700 to 6,200 for the same reason. Regents Hall, McCoy Hall and the Allen Center (300 to 400 windows each) are about 5,450 to 5,850 with a 24 by 12 metre grid.
- About 5,000 triangles at most for a landmark, and 250 for a walker. The Audian Theater is the one exception (about 10,200 triangles and its own picture), as the showpiece that set the style. Martin Stadium (about 4,000 triangles) also has its own picture, for its painted field and boards, and so does Beasley Coliseum (about 820), for its painted roof and sign. The Football Operations Building (about 1,600) has a small strip of its own, just for the Cougar head on its brick tower. Bohler Gym (about 4,700), Hollingbery Field House (about 2,700), the Compton Union Building (about 2,400), Bryan Hall (about 4,300, with its clock tower), Holland Library (about 2,400), Murrow Hall (about 3,500), Thompson Hall (about 2,500), Stevens Hall (about 1,600), Troy Hall (about 2,200), the Kimbrough Music Building (about 1,800), Schweitzer Engineering Hall (about 2,300), the PACCAR Environmental Technology Building (about 2,500), The Spark (about 2,200), the Elson S. Floyd Cultural Center (about 3,600), Terrell Library (about 4,200), Smith Gym (about 3,400), the Jordan Schnitzer Museum of Art (about 1,800), the Brelsford WSU Visitor Center (about 600), Elmina White Honors Hall (about 5,000), Northside Residence Hall (about 3,200), Hulbert Hall (about 2,000), Cleveland Hall (about 1,600), Goertzen Hall (about 1,600), Heald Hall (about 2,300), the three Stephenson towers (about 3,700 to 3,900 each), Orton Hall (about 2,900), WSU Health & Wellness Services (about 3,100), the Fine Arts Center (about 3,800), the Plant Biosciences Building (about 2,500) and the Allen Center for Global Animal Health (about 3,600), remade to their true shape, use only the shared sheet. The biggest halls, with 200 or more windows (Community/Duncan Dunn, Wilmer-Davis), are about 5,600 to 5,900 even with the coarser grid; the frames and sills are most of it. Fulmer and the Veterinary Teaching Hospital are about 5,700 to 6,200 for the same reason. Regents Hall, McCoy Hall and the Allen Center (300 to 400 windows each) are about 5,450 to 5,850 with a 24 by 12 metre grid.
- About 5,000 triangles at most for a landmark, and 250 for a walker. The Audian Theater is the one exception (about 10,200 triangles and its own picture), as the showpiece that set the style. Martin Stadium (about 4,000 triangles) also has its own picture, for its painted field and boards, and so does Beasley Coliseum (about 820), for its painted roof and sign. The Football Operations Building (about 1,600) has a small strip of its own, just for the Cougar head on its brick tower. Bohler Gym (about 4,700), Hollingbery Field House (about 2,700), the Compton Union Building (about 2,400), Bryan Hall (about 4,300, with its clock tower), Holland Library (about 2,400), Murrow Hall (about 3,500), Thompson Hall (about 2,500), Stevens Hall (about 1,600), Troy Hall (about 2,200), the Kimbrough Music Building (about 1,800), Schweitzer Engineering Hall (about 2,300), the PACCAR Environmental Technology Building (about 2,500), The Spark (about 2,200), the Elson S. Floyd Cultural Center (about 3,600), Terrell Library (about 4,200), Smith Gym (about 3,400), the Jordan Schnitzer Museum of Art (about 1,800), the Brelsford WSU Visitor Center (about 600), Elmina White Honors Hall (about 5,000), Northside Residence Hall (about 3,200), Hulbert Hall (about 2,000), Cleveland Hall (about 1,600), Goertzen Hall (about 1,600), Heald Hall (about 2,300), the three Stephenson towers (about 3,700 to 3,900 each), Orton Hall (about 2,900), WSU Health & Wellness Services (about 3,100), the Fine Arts Center (about 3,800), the Plant Biosciences Building (about 2,500) and the WSU Public Safety Building (about 1,000), remade to their true shape, use only the shared sheet. The biggest halls, with 200 or more windows (Community/Duncan Dunn, Wilmer-Davis), are about 5,600 to 5,900 even with the coarser grid; the frames and sills are most of it. Fulmer and the Veterinary Teaching Hospital are about 5,700 to 6,200 for the same reason. Regents Hall, McCoy Hall and the Allen Center (300 to 400 windows each) are about 5,450 to 5,850 with a 24 by 12 metre grid.
- About 5,000 triangles at most for a landmark, and 250 for a walker. The Audian Theater is the one exception (about 10,200 triangles and its own picture), as the showpiece that set the style. Martin Stadium (about 4,000 triangles) also has its own picture, for its painted field and boards, and so does Beasley Coliseum (about 820), for its painted roof and sign. The Football Operations Building (about 1,600) has a small strip of its own, just for the Cougar head on its brick tower. Bohler Gym (about 4,700), Hollingbery Field House (about 2,700), the Compton Union Building (about 2,400), Bryan Hall (about 4,300, with its clock tower), Holland Library (about 2,400), Murrow Hall (about 3,500), Thompson Hall (about 2,500), Stevens Hall (about 1,600), Troy Hall (about 2,200), the Kimbrough Music Building (about 1,800), Schweitzer Engineering Hall (about 2,300), the PACCAR Environmental Technology Building (about 2,500), The Spark (about 2,200), the Elson S. Floyd Cultural Center (about 3,600), Terrell Library (about 4,200), Smith Gym (about 3,400), the Jordan Schnitzer Museum of Art (about 1,800), the Brelsford WSU Visitor Center (about 600), Elmina White Honors Hall (about 5,000), Northside Residence Hall (about 3,200), Hulbert Hall (about 2,000), Cleveland Hall (about 1,600), Goertzen Hall (about 1,600), Heald Hall (about 2,300), the three Stephenson towers (about 3,700 to 3,900 each), Orton Hall (about 2,900), WSU Health & Wellness Services (about 3,100), the Fine Arts Center (about 3,800), the Plant Biosciences Building (about 2,500) and the Chinook Student Center (about 2,000), remade to their true shape, use only the shared sheet. The biggest halls, with 200 or more windows (Community/Duncan Dunn, Wilmer-Davis), are about 5,600 to 5,900 even with the coarser grid; the frames and sills are most of it. Fulmer and the Veterinary Teaching Hospital are about 5,700 to 6,200 for the same reason. Regents Hall, McCoy Hall and the Allen Center (300 to 400 windows each) are about 5,450 to 5,850 with a 24 by 12 metre grid.
- Painted surfaces use the shared painted sheet, not a texture of their own.
- Origin at ground level at the outline's centre, 1 unit = 1 m.
- Every file gets its `assets/LICENSES.csv` row.
