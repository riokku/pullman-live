# 0042: The planting strips east of Pine

## Context

Chris asked for every missing piece of the rebuilt downtown. An aerial photo from April 2025 shows planting along Main east of Pine Street. On the north side, a long planted strip runs out in the parking lane in front of the shops, about 24 m long, with white stripes on the street at its west end. On the south side, two planted beds run along the curb in the wide sidewalk. Here the photo lines up with the map's streets to within a metre, so the strips are placed from measurements of the photo.

## Decision

- **The north strip is a long bulb-out.** It's built like the corner bulb-outs (0039): a concrete curb round red brick, with a planting bed of low shrubs and white stripes on the street past its nose. It runs along the north curb from x −38.3 (its rounded nose, facing the oncoming traffic) to x −14. To make this possible, a bulb-out can now be any length (`length` in `BulbOut`), and a longer bed gets more shrubs, about one every 0.8 m; the corner bulb-outs are unchanged. The strip is laid straight from the curb at one end to the curb at the other, because Main bends slightly here.
- **The south beds are raised beds in the sidewalk.** `src/plantingStrips.ts` builds two raised beds along the south curb, at x −71.7 to −63.3 and −55 to −42. Each starts 0.4 m back from the curb and is 2.6 m deep. It has a 20 cm concrete rim round mulch and a row of low shrubs. The second starts just east of the lamp post there; in the photo, the lamp stands at that bed's end. The beds are shallower than in the photo, so the narrower sidewalk on our map still leaves room to walk past.
- **Snow** settles on them like on the bulb-outs.

## Consequences

- East of Pine, Main has its greenery along both curbs, in the same style as the corners.
- Their positions are fixed in code, measured from the photo. If the map's streets move, they need measuring again.
- The trees and lamps that stand in the real strips aren't added; downtown's lamp posts and street trees stay where decisions 0035 and 0036 put them.
- Tested in `tests/plantingStrips.test.ts`: the north strip runs from its nose to its end along the north curb, stays in the parking lane and has its stripes past its nose; the south beds lie in the sidewalk, behind the curb, clear of buildings, lamp posts, street trees and benches.
