# 0151: Thai Ginger's building remade

## Context

Thai Ginger Restaurant & Bar is at 300 South Grand Avenue, in a single-storey building on the east side of the street. Its OpenStreetMap outline is about 33 m by 28 m, turned about 33 degrees to the map, with one end facing Grand Avenue and a lower part in its northern corner. The aerial view shows a pale roof with a few units and two red patches by the corners on Grand Avenue, with the car park to the south.

The first model was read from the aerial view alone, with tan stucco, a flat roof and red boards. Written notes taken by hand from Street View pictures of July 2025 now describe it:

- grey textured stucco walls, with maroon trim round the entry;
- a low barrel-vaulted (curved) roof in pale grey over the main room, with units on it, and a flat section at the back;
- a coral-red fabric awning with a rounded top that wraps the front corner, with a cream panel on its front (Thai Ginger in red serif letters, "a Restaurant & Bar" small underneath in dark letters) and a small cream panel on its side reading "Authentic Thai Cuisine";
- a glass door in a maroon frame with narrow side lights at the corner, and two dark-tinted punched windows on the street side, one with a neon OPEN sign;
- a tall, narrow maroon pole box at the street edge of the car park, which looked blank.

## Decision

- **Matched to the notes.** `docs/painting/thai_ginger.py` keeps the true shape and builds:
  - grey stucco walls throughout (the tan, the darker foot, the terracotta band and the red boards are gone);
  - the main room under a low barrel vault, curving across its width and rising about 1.4 m, with arched ends and two units on top, and the flat roof with its parapet over the back and the northern corner's lower part, as before;
  - the entry by the front corner on Grand Avenue: a glass door with narrow side lights in a maroon frame, inside a maroon surround;
  - the coral awning with its rounded top, wrapping the corner from the entry round onto the car park side, with the cream panel and its lettering on the front and the small cream panel on the side;
  - dark-tinted punched windows: two on Grand Avenue, one with a lit OPEN sign in red with a blue border, and more along the car park side, the north side and the lower part;
  - a second, smaller coral awning over the side door of the lower part, where the aerial view shows the other red patch;
  - the blank maroon pole box at the car park's street edge.

  It's about 1,300 triangles.
- **Plain block letters** for the signs (decisions 0113, 0136); THAI GINGER is in block capitals rather than serif. THAI GINGER and the OPEN sign light up after dark.

## Consequences

- The restaurant now reads as the real one from Grand Avenue: a grey building with a curved roof and the coral awning round its corner, the cream sign on the awning and the OPEN sign in the window.
- Still estimates: the vault's height and how far back it runs, which way it curves, the heights of the walls, and where the windows and the side door are. The second awning is read from the aerial view, not the notes.
