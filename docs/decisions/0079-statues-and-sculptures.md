# 0079: Statues and sculptures

## Context

OpenStreetMap maps five pieces of public art in Pullman as statues or sculptures: the Cougar Bronze Statue on campus (which the guided tour already stops at), The Caring Call (a metal statue by Larry Anderson), an unnamed sculpture given by the Class of 1944 (by Avard T. Fairbanks) outside the Lewis Alumni Centre, and two more unnamed sculptures, one in the middle of a round garden.

WSU's own news pages describe and picture two of them (Street View was ruled out, as it needs a paid Google account):

- The bronze cougar is **Cougar Pride** by Mike and Chester Fields (2008), on the northeast corner of the stadium: a cougar stepping down a jagged rock on an eight-sided pedestal faced with tan-brown granite, about 15 feet tall in all.
- **The Caring Call** shows "a 1940s-era veterinarian helping care for a boy's young calf": the vet standing in a cap and boots, his bag at his feet, the boy kneeling with the calf. The figures stand on the paving, in grey-green weathered bronze. None of them was on the map, so the tour's "bronze cougar" stop looked at an empty lawn.

## Decision

- **Where OpenStreetMap maps them.** `fetch-map` keeps each `tourism=artwork` mapped as a statue, bust or sculpture, as a point (or the middle of a small mapped area), with its kind: Cougar Pride (a name with "cougar" in it), The Caring Call (by its name), another statue of a person, or any other sculpture. Murals and other flat art are left out.
- **Modelled on the photos where there are any:**
  - Cougar Pride is a dark bronze cougar, well bigger than life, stepping down a heap of dark rock, head low and tail curling down behind, on an eight-sided tan-brown granite pedestal, about 4.3 m tall in all;
  - The Caring Call is the vet holding up a bottle with the calf's lead in his other hand, his bag beside him, and the boy kneeling with his arms round the calf's neck, in grey-green bronze on a round patch of paving.
- **Stand-ins for the rest,** each in bronze on a grey stone plinth with a base and a cap:
  - another statue of a person (none is mapped yet) is a figure in a long coat, a little bigger than life, one hand cupped at the mouth as if calling out;
  - any other sculpture is a spiral of thin bronze fins twisting up round a stem, since the map doesn't say what it shows.
- **Facing the nearest path.** Each turns to face the nearest path or street within 25 m, and is stepped clear of streets and out of buildings as the hydrants are.
- **Solid in drive mode** (the car bumps the pedestal or the figures, not the cougar's head reaching out high above), and the lidar-survey bushes keep clear of them.

## Consequences

- The tour's cougar stop has its cougar.
- The three other sculptures are spirals, a stand-in: the real pieces look different. Fairbanks designed WSU's leaping cougar, so the Lewis Alumni Centre piece may be one, but no source found says so. Chris can say what they show, and they can be modelled to match.
- "Red Forest", Deborah Butterfield's bronze horse unveiled in 2023 at the Veterinary Teaching Hospital's entrance, isn't in OpenStreetMap yet, so it isn't drawn.
- New art appears only when someone maps it in OpenStreetMap.
