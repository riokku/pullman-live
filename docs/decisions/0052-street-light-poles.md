# 0052: Street light poles

## Context

Chris asked for the neighbourhoods across town to be polished overnight. Outside downtown Main, the street lights were glowing points about 7 m over the side of each street at night (one every 38 m along the major streets and every 60 m along the minor ones, on alternate sides), with nothing holding them up, and nothing at all to see by day. Most of Pullman's neighbourhood street lights are a lamp on an arm out from a wooden utility pole.

## Decision

- **A pole for each light.** `src/streetLightPoles.ts` works out where the lights are, as before, and stands a pole for each one 2.1 m behind the curb, behind a sidewalk that runs right at the curb. The light's glow moves to the end of the pole's arm, just over the curb.
- **Kept clear.** A pole stays at least 0.5 m clear of another street's curb, 0.3 m of a footpath, 0.5 m of a building and 0.8 m of a tree trunk (the lidar survey's and the street trees), and 0.3 m from the side of a house's front walk on its side of the street (see `0051-front-walks.md`; 62 poles stood on a walk before that). Where its spot isn't clear, it moves up to 9 m along the street; where nothing near is clear, that light is left out. Of about 3,030 lights, 4 are left out.
- **Bridges.** A light on a bridge keeps its glow over the railing, with no pole (it would stand in the river or the road below).
- **Built in code, storybook style.** A tapered brown wooden pole 8.5 m tall with a dark cap, a grey arm rising gently 2.1 m out over the street with a brace under it, and a rounded grey lamp head at its end. Under the head, a pale lens lights up warm at night, the way downtown's lamp globes do. About 200 triangles, and all the poles are one instanced mesh.
- **Quick enough.** Placing them takes about 40 ms as the map loads. The shared grid keys its squares by number, as in the driveways change, which helps here.

## Consequences

- By day the streets have their light poles; at night the glows hang from real lamps.
- The poles are placed by rule, like the lights were. Real poles stand where the power company put them, often on one side of the street only. The newer neighbourhoods now have slim metal poles instead (see `0058-metal-poles-on-newer-streets.md`).
- The poles are scenery only: drive mode's cars pass through them for now.
- Tested in `tests/streetLightPoles.test.ts`: the spacing and alternate sides, behind the curb, the glow at the end of the arm, more often on major streets, no poles on bridges, moved clear of trees, crossing streets and front walks on their own side, left out where nothing is clear, and the model's size.
