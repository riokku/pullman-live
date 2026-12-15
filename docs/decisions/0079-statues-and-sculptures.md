# 0079: Statues and sculptures

## Context

OpenStreetMap maps five pieces of public art in Pullman as statues or sculptures: the Cougar Bronze Statue on campus (which the guided tour already stops at), The Caring Call (a metal statue by Larry Anderson), an unnamed sculpture given by the Class of 1944 (by Avard T. Fairbanks), and two more unnamed sculptures, one in the middle of a round garden. None of them was on the map, so the tour's "bronze cougar" stop looked at an empty lawn.

## Decision

- **Where OpenStreetMap maps them.** `fetch-map` keeps each `tourism=artwork` mapped as a statue, bust or sculpture, as a point (or the middle of a small mapped area), with its kind: a cougar (by its name), a statue of a person, or any other sculpture. Murals and other flat art are left out.
- **A bronze on a stone plinth.** Each piece is drawn in bronze on a grey stone plinth with a base and a cap:
  - the cougar prowls on a long plinth, a little bigger than life, head low and tail curling down behind;
  - a statue of a person is a figure in a long coat, a little bigger than life, one hand cupped at the mouth as if calling out;
  - any other sculpture is a spiral of thin bronze fins twisting up round a stem, since the map doesn't say what it shows.
- **Facing the nearest path.** Each turns to face the nearest path or street within 25 m, and is stepped clear of streets and out of buildings as the hydrants are.
- **Solid in drive mode,** and the lidar-survey bushes keep clear of them.

## Consequences

- The tour's cougar stop has its cougar.
- The figure and the spiral are stand-ins: the real pieces look different. Chris can say what the Fairbanks piece and the unnamed sculptures show, and they can be modelled to match.
- New art appears only when someone maps it in OpenStreetMap.
