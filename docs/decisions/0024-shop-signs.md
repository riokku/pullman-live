# 0024: Name boards on the code-built shops

## Context

About 50 shops, restaurants and banks have no hand-made model. The shop kit builds them in the
storybook style from their outlines (decision 0019): shop windows and an awning on the street side.
But nothing said which shop was which, while the hand-made shops downtown all have their real sign
words. Two shop fronts were also wrong:

- Via Family Chiropractic, on Kamiaken Street, was surveyed as an office (decision 0021), so it had
  windows all round and no shop front.
- Columbia Bank on Grand Avenue faced State Street, behind it. A shop faced the nearest street, and
  State Street is a few metres nearer than Grand Avenue.

## Decision

- Every code-built shop with a name gets a painted board over its shop front, just above the
  awning and below the cornice or the upper floors' windows. The name is in raised letters on the
  board, as the style guide asks ("small words are shapes, not paint"), each letter leaning and
  bobbing a little.
- The name comes from the shop pins inside the building. A building with several pins (a strip
  mall) gets one board for each shop, over its own stretch of the front. A building with no pin
  uses its own name from OpenStreetMap. A building with neither gets no sign: we don't make
  names up.
- A long name gets smaller letters, or two lines if that keeps them bigger. A big store's one name
  goes over its entrance, in bigger letters.
- Boards are pale with dark letters in the awning's colour, or dark green, blue, plum or brown with
  cream or gold letters.
- The letters are DejaVu Sans Bold, the typeface of the hand-made landmark signs (Blender's
  default). `tools/make-sign-font.mjs` cuts it down to the 108 letters signs need (38 KB) in
  `src/fonts/`, with its licence notice beside it. The letters are part of the buildings' one mesh,
  so they cost no extra draw calls; they add about 63,000 triangles (5%).
- A shop faces the street of its address where a pin has one ("225 North Grand Avenue", "520 S
  Grand Ave"), and otherwise the nearest street, as before. That turns Columbia Bank to Grand
  Avenue, and five other shops to their own streets. A shop front only goes on a wall at least
  4.5 m long, so a cut corner that happens to face the street doesn't get it.
- Where a shop faces neither street (a shopping centre facing its parking lot, as Dollar Tree and
  Pets are People Too do), its front is set by hand in `SURVEYED_FRONTS` in `src/buildingSurvey.ts`,
  checked by eye from the air. All 74 code-built shops were checked this way against aerial
  photos; 11 faced a grass bank, a creek, a loading yard or the wall next door, and now face their
  parking lot instead. The rest already faced their street or their parking lot. Drive-ins, shops
  with parking on two sides and shops whose door can't be seen from the air were left as the rules
  set them.
- Via Family Chiropractic is surveyed as a shop. A business tagged `commercial` with a shop pin
  inside (Domino's, Merry Cellars) gets a shop front too.

## Consequences

- Every named shop can be found by its sign, as it can in town.
- A sign is only as right as OpenStreetMap's name and address. Fixing a name there fixes the sign
  the next time the map data is fetched.
- After dark the letters' faces glow warm, as if lit from inside, the same way the lamps on the
  hand-made landmarks glow (they are marked LAMP for the painted material). Their sides stay painted.
