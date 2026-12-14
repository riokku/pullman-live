# 0040: Downtown's benches

## Context

Chris asked for the bulb-outs and benches on downtown Main, as part of making downtown look the way it does since Main Street was rebuilt in 2024. One of his photos shows a dark bench standing against a shopfront, facing the street. Before this, downtown's sidewalks had no benches. The aerial photo can't show where each bench is, so their real positions aren't known.

## Decision

- **Backs to the shops, facing the street.** `src/benches.ts` stands each bench 0.55 m out from a shop's wall, facing Main, as in the photo.
- **Evenly spaced, only in front of shops.** Benches are spread about every 30 m along each stretch of sidewalk between the crossing streets (decision 0037), at least 6 m from either end. A bench moves up to 8 m along the sidewalk to find a spot where a shop wall runs behind its whole length, the sidewalk is at least 3.2 m wide, and it's at least 2.5 m from a street tree or lamp post. Where there's no such spot, it's left out. To make this possible, each sidewalk point now records whether a shop's wall stands at its outer edge (`shop` in `SidewalkPoint`). This gives 19 benches: 10 on the north sidewalk and 9 on the south.
- **Built in code, storybook style.** Two black iron ends, each with a foot, legs, an arm rest and a back post leaning back a little, and dark wooden slats for the seat and the back, with the painted light in their colours. It is about 1.8 m long, under 1,000 triangles and one instanced mesh for all of them.

## Consequences

- Downtown's sidewalks have somewhere to sit, in the style of the real ones.
- The exact spots are approximate; moving or adding one means changing the spacing rules, not a list.
- In drive mode the benches are solid: the car bumps off them (decision 0047). Nobody sits on them yet.
- Tested in `tests/benches.test.ts`: on both sidewalks, backs to a building and facing Main, clear of trees, lamp posts, crossing streets and each other, and bench-sized.
