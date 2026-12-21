# 0148: Paradise Creek Brewery's building remade

## Context

Paradise Creek Brewery's Trailside Taproom is one unit of a long building on SE Riverview Street, beside the rail trail. Its OpenStreetMap outline is about 58 m by 16 m, turned about 45 degrees to the map. The aerial view shows a low red-brown metal roof with its ridge along the length, a lower annex at the south-east end, and a cluttered patio strip along the street side.

The first model was read from the aerial view alone, with cream board walls and green signs. Written notes taken by hand from Street View pictures of July 2025 now describe it:

- painted concrete block: the taproom sky blue, the neighbouring units plain grey with roll-up doors;
- a big mural on the taproom: BREWERY in huge black block capitals with a hooked black arrow pointing down to the door, above a Palouse landscape of golden rolling hills over rows of green crops;
- a green door with a window, a small wood-framed window, a glass roll-up garage door at the right and a dark side door, with a small wood-look plaque in the shape of the state beside the door;
- a roof that looks flat from the street, with a dark edge strip, and floodlights along the top of the wall;
- a fenced patio: a weathered board fence on a rounded-stone base, picnic tables, a cable-spool table, strings of café lights, a grey banner with pink capitals, and dog water bowls by the wall.

## Decision

- **Matched to the notes.** `docs/painting/paradise_creek_brewery.py` keeps the true shape and builds:
  - the taproom's unit in sky-blue block, about 25 m along the street side where the aerial view shows the patio, and the other units, the ends and the annex in grey block with roll-up doors;
  - the mural, painted round the doors and windows, with BREWERY and its arrow down to the green door;
  - the taproom's doors and windows as the notes list them, and the plaque as a plain wooden shape;
  - the roof kept low, the way the aerial view shows it, so it reads as flat from the street, with a dark edge and floodlights;
  - the fenced patio with its gate by the door, five picnic tables, the cable-spool table, the café lights strung from the wall to poles at the fence, the GO COUGS! banner and the dogs' bowls.

  It's about 2,100 triangles.
- **The TRAILSIDE TAPROOM and PARADISE CREEK BREWERY boards are gone**; the notes show neither.
- **Plain block letters** for BREWERY and the banner (decisions 0113, 0136). The plaque's small lettering is left off, too small to read.
- **The café lights and floodlights glow at night** with the map's lamp material.

## Consequences

- The taproom now reads as the real one: the blue mural wall with BREWERY and its arrow, behind the fenced patio and its lights, between plain grey units.
- Still estimates: exactly where the taproom's unit starts and ends along the building, the mural's details, the banner's wording on any day, and the heights.
