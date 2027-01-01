# 0289: The real Cougar logo on fans' gear

## Context

Game day's gear had plain lettering (COUGS, PULLMAN), because we'd settled on no WSU logos outside the buildings that really carry one. Asked whether the fans' gear should have the real logo, Chris said yes.

## Decision

- **WSU's own Cougar head, from brand.wsu.edu,** goes on the fans' gear: most shirts, the flags, the canopies' roofs, the foam fingers, cups, cool boxes, camp chairs and cornhole boards. It's the same drawing as on Martin Stadium's field.
- **One plain colour, never redrawn:** white on crimson and dark gray, crimson on everything else. Its shape isn't changed.
- **Team jerseys:** about a third of the crowd at the tailgates wear one, with COUGARS and a big number on the front and the number on the back.
- **Only on things WSU fans would really have.** It stays off Pullman Live's own name, icon, buttons and sharing picture, so the map still looks unofficial.
- **Drawn in code** from its outline (`src/cougarHead.ts`), sharp at any size, with no new picture to download.

## Consequences

- The logo is WSU's trademark. It isn't covered by this project's licence, and README.md says so.
- WSU hasn't given permission. If Pullman Live starts to earn money, or WSU objects, ask WSU first or take it off: making `shirtFront` return only lettering and removing the `stampLogo` calls does that.
- The players' helmets and the band still have no logo.
