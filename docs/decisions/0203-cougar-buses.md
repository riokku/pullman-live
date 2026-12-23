# 0203: Buses in the real cougar paint

## Context

Each bus was painted in its route's colour. Chris sent a photo of the real "Go Cougs!" bus and asked for the graphics to reflect the real thing, on the same storybook shape (decisions 0201 and 0202).

## Decision

- **Every bus wears the design in the photo:** crimson, a cougar's face as tall as the bus, claw marks, and "Go Cougs!" towards the back. Wheels are maroon; mirrors and bike rack are dark.
- **It is our own painting**, drawn in code when the map starts (`src/transit/busWrap.ts`), not copied from the photo. The face is flat tones of fur, like a printed poster.
- **It runs over the side windows**, see-through, as on the real bus. The driver's window and the doors stay clear.
- **The sign shows the bus's route name** in red lights.
- **The route's colour** stays on the roof arrow, the trail behind the bus and the route lines. The roof is cream, so the arrow shows.
- **Branding:** the map still carries no logos. The Pullman Transit seal, web address and phone number in the photo are left out. "Go Cougs!" is WSU's cheer, used because Chris asked for the real design. If Pullman Live ever earns money, check with WSU first.

## Consequences

- Buses on different routes look alike from the side: tell them apart by the arrow, the sign, or a tap.
- Not every real bus wears this design, and the map doesn't know which do.
- One shared picture, 2048 by 1270 dots (half that each way on phones), painted in about a twentieth of a second on the development laptop.
- Tested in `tests/busModel.test.ts`.
