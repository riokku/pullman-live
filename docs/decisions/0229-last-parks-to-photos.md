# 0229: The last parks that match current photos

## Context

Decisions 0217 and 0222 put seven parks right. Pullman's smaller parks were still mostly bare grass: Harrison Tot Lot had no playground at all, Terre View Park had no pond, Mary's Park had made-up swings, and Itani Park's open pavilion was a closed hut.

## Decision

- One file for each park in `src/parks/`, as before: Terre View Park, Mary's Park, Harrison Tot Lot, Woodcraft Park, Itani Park, Spring Street Park and Petry Natural Area.
- Positions are traced from aerial photos (Esri World Imagery) and the city's public list of park amenities. Shapes and colours are after ground photos in the city's 2019–2024 parks plan, and for Mary's Park, news, visitor and Kiwanis pages. All were looked at, never copied. The plan's own aerials are Google's and were not used.
- Mary's Park's name board leaves out the logos on the real one.
- The new shapes are in `src/parkStructures.ts`, with the posts, bars and slides they share with `src/parkThings.ts` in `src/parkPieces.ts`.
- A park file can now also add or take off a playground, mark a gravel lot as paved, lay a floor level (the skate park), and say where the survey's "bushes" are really reeds or a shade sail.
- City Playfield's ten floodlights light up after dark. They join the street lights' glow and the painted lamplight, so they add no real lights and no work per frame.

## Consequences

- Mary's Park adds 18,000 triangles, the other six 13,000 between them.
- Seen only from above, so guessed from the side: Harrison's new play sets, Terre View's north play set and restroom, Mary's Park's restroom, and Spring Street's shelter.
- The skate park has its main ramps, box and ledges, not every slope.
- Where Woodcraft's swinging bench hangs, and which way Petry's bench and tables face, are guesses.
- The floodlights glow in the street lights' warm colour, and are on all night, all year.
- Left alone: the school and apartment playgrounds, and Sunrise and Gannon parks, as we have no ground photos of them yet. The city's plan has photos of Emerald Pointe Park, which is open grass as drawn, and of Conservation Park, which still has to be checked.
