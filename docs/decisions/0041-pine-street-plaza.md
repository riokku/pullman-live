# 0041: Pine Street Plaza and its crossing

## Context

Chris asked for every missing piece of the rebuilt downtown. Pine Street Plaza is the paved walk running north from Main to the creek, between the Bridgeway building and its neighbour. Each October, the Pullman Civic Trust puts up its pumpkin wall there. The map showed it as a strip of grass with a path. The 2024 rebuild of Main Street (which also covered Pine Street and Pine Street Plaza) laid a band of light concrete right across Main where the plaza meets Pine Street. An aerial photo from April 2025 shows the band, about 17 m along the street and curb to curb, and the plaza paved wall to wall.

## Decision

- **The plaza is paved.** `src/pinePlaza.ts` covers it in light concrete scored into 2 m squares. The outline (`PLAZA`) is measured from the two buildings' walls, running 0.3 m under each, from the creek bank to Main's north sidewalk. The sidewalk's own paving stays on top where the two meet.
- **A concrete band across Main.** The same paving runs across Main from curb to curb, from x −157.5 (just west of the plaza) to x −140 (the far side of Pine Street). It sits on the asphalt, under the painted crosswalks, the bulb-outs and their stripes. The concrete is a warm grey, a shade darker than it looks from the air, so the white crosswalk stripes still show on it.
- **Snow** settles on both, as on the sidewalks.

## Consequences

- The plaza reads as a paved square, and Main has a light band where people cross to and from it.
- The aerial photo sits a few metres off the map's own buildings and streets, so the band was placed from the map's streets, using the photo's sizes; it may be a metre or two off.
- The pumpkin wall, the plaza's trees and its seating aren't built. Pine Street south of Main stays asphalt.
- Tested in `tests/pinePlaza.test.ts`: the plaza fills the gap between its buildings and reaches Main's sidewalk; the band runs curb to curb across Main, covers the plaza's mouth and Pine Street's, and lies on the asphalt; both face up.
