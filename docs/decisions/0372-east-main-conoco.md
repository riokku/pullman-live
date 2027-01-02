# 0372: The Conoco where Main and Paradise meet

## Context

Chris asked for the plain buildings on East Main to be finished. One showed as a green cottage beside an empty red canopy, both on a lawn. [Conoco](https://www.conoco.com/station/CON-JMT-PULLMAN-0000904950/) and [JMT Petroleum](https://jmtpetro.com/locations/) list a gas station there, 485 East Main. OpenStreetMap doesn't name it.

## Decision

- **Built in Blender** by `docs/painting/conoco.py`: one model holds the store, the canopy, the pumps and the price sign. The canopy the map draws as a building of its own is left out.
- **The survey gives the shape:** the 2024 lidar has the store's walls, its taller west end, its roof, the canopy's edges and height, and where the pole sign stands.
- **The rest is a guess.** We found no photo to work from. Most places wait for one (decision 0361), but a gas station with its real name, size and place is nearer the truth than a cottage.
- **The name is in plain letters.** Conoco's red is used, and its logo isn't.
- **It's paved from street to street**, as the aerial photo shows, in `src/sites/conoco.ts`.

## Consequences

- Guesses to check when someone has a photo: the store's doors, windows and wall colour, the number of pumps, and how the red is used.
- The prices on the sign are made up and don't change.
