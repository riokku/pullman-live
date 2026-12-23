# 0225: More of WSU's walks matched to photos

## Context

Decision 0219 paved Terrell Mall and the walks round Bryan and Thompson halls in their true shapes. The malls leading off them were still plain strips of concrete through grass.

## Decision

- **One more file for each place** in `src/sites/`, traced over the aerial photo as in 0219:
  - Library Road Mall, north of Bryan Hall and south of Terrell Mall (`campus-library-road.ts`).
- **The long stepped stretch is real steps.** Beside Abelson Hall the mall has flights of low steps on one side and a ramp on the other. Each flight climbs to a level landing laid with the mall's own pavers (`top` on a flight), with one black rail down its middle.
- **New pieces:** small cool-grey pavers (`cobble`), walls of pale split blocks (`block`) and clipped evergreen shrubs (`shrubs`).
- **People keep off the beds.** The mapped path ran straight through them, so a place can now move a mapped path (`ways`). It only moves on the map we draw, and it stays joined to the others.
- **No street lights on the malls.** The map's own wooden light poles are left out on or beside this paving, because the real lamps are traced.

## Consequences

- Steps and rails on Library Road Mall come from one photo in WSU's 2025 design guidelines, taken from its foot. The upper flights are far off in it: their number is read from the rails in the aerial photo.
- Which plants grow in the beds is a guess from that photo. Lamps stand where the aerial photo shows their shadows start.
- Driving over the steps, a car still follows the ground under them, as at the Compton Union Building.
