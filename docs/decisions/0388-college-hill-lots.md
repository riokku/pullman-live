# 0388: College Hill's lots get their spaces and cars

## Context

Chris asked to work outwards from downtown towards campus. College Hill's yards were traced in decision 0252, but its apartment and house lots were drawn as blank asphalt pads, like big driveways. The aerial photos show painted rows, and most of the lots packed with students' cars.

## Decision

- **Thirteen lots become real lots** in `src/sites/college-hill-lots.ts`, moved out of `src/yards/collegeHill.ts`: painted spaces, parked cars and snow all follow by the usual rules (0171, 0208).
- **Aisles follow the photos.** Each lot's rows were drawn over Esri's aerial photo and checked there. Two lots have slanted rows (`src/parkingSlants.ts`).
- **They're as full as they look.** Most are about 70 % full; the freshly painted one by Maiden Lane, the concrete one above Reaney Park and the small walled one are nearly empty.
- **Two more followed**, traced the same way: the corner of Oak and Monroe, and the lot across Oak that runs on behind the apartments. The concrete lot above Reaney Park is now concrete right through, without the map's asphalt lane across it.

## Consequences

- Gravel yards and pads where no rows can be made out stay as they were.
- Some lots have a few spaces along their ends that the photo doesn't show clearly.
- The tandem spaces on Maple Street's big lot (one car behind another) are drawn as ordinary rows.
- The photos were only looked at; none is in the project.
